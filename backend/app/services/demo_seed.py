import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import cv2
import numpy as np
from PIL import Image
from sqlalchemy.orm import Session

from app.db.models import (
    AlertNotification,
    AlertRecipient,
    DetectionRecord,
    EnvironmentalMetric,
    InspectionLog,
    MiningZone,
    NotificationDelivery,
    RiverStretch,
    SatelliteObservation,
)
from app.services.change_detection import BaselineCVChangeDetector
from app.services import notification_service, settings_service
from app.services.permission_service import verify_location_against_zones
from app.services.risk_engine import compute_explainable_risk


def _generate_river_scene(
    seed: int,
    variant: str,
    width: int = 640,
    height: int = 480,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Generate realistic synthetic multi-temporal river corridor RGB imagery (Before & After)
    with water channel, natural sandbars, riparian vegetation, and scenario-specific disturbances.
    """
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)

    # Winding river centerline across image
    freq = 2.0 * np.pi / width
    phase = rng.uniform(0.0, 2.0)
    center_y = height * 0.5 + 68.0 * np.sin(xx * freq * 1.15 + phase) + 22.0 * np.cos(xx * freq * 2.3)
    dist_from_center = np.abs(yy - center_y)

    # Natural terrain texture noise
    noise_coarse = cv2.GaussianBlur(rng.normal(0, 1, (height // 4, width // 4)).astype(np.float32), (0, 0), 3.0)
    noise_coarse = cv2.resize(noise_coarse, (width, height), interpolation=cv2.INTER_CUBIC)
    noise_fine = rng.normal(0, 4.5, (height, width)).astype(np.float32)

    # Base riparian agricultural / vegetated floodplain
    before = np.zeros((height, width, 3), dtype=np.float32)
    before[:, :, 0] = 56 + noise_coarse * 14 + noise_fine
    before[:, :, 1] = 88 + noise_coarse * 18 + noise_fine
    before[:, :, 2] = 52 + noise_coarse * 10 + noise_fine

    # Subtle field patch grid on floodplain
    for _ in range(18):
        fx = int(rng.integers(0, width - 90))
        fy = int(rng.integers(0, height - 70))
        fw = int(rng.integers(45, 110))
        fh = int(rng.integers(35, 85))
        tone = rng.uniform(-12, 16)
        before[fy : fy + fh, fx : fx + fw, 0] += tone * 0.8
        before[fy : fy + fh, fx : fx + fw, 1] += tone * 1.1

    # Exposed sandbar zone flanking the water channel
    sand_width = 78.0 + 18.0 * np.sin(xx * freq * 1.8 + 0.7) + noise_coarse * 9.0
    sand_mask = dist_from_center < sand_width
    before[sand_mask, 0] = 198 + noise_coarse[sand_mask] * 12 + noise_fine[sand_mask]
    before[sand_mask, 1] = 182 + noise_coarse[sand_mask] * 11 + noise_fine[sand_mask]
    before[sand_mask, 2] = 148 + noise_coarse[sand_mask] * 9 + noise_fine[sand_mask]

    # Active water channel inside the sandbar
    water_width = 34.0 + 8.0 * np.cos(xx * freq * 2.1) + noise_coarse * 4.5
    water_mask = dist_from_center < water_width
    before[water_mask, 0] = 32 + noise_coarse[water_mask] * 6 + noise_fine[water_mask] * 0.5
    before[water_mask, 1] = 74 + noise_coarse[water_mask] * 8 + noise_fine[water_mask] * 0.5
    before[water_mask, 2] = 98 + noise_coarse[water_mask] * 9 + noise_fine[water_mask] * 0.5

    after = before.copy()
    # Slight realistic seasonal atmospheric / illumination offset
    after[:, :, 0] += 4.0
    after[:, :, 1] += 3.0
    after[:, :, 2] += 2.0

    # Add scenario-specific disturbances in "After"
    if variant == "high_excavation":
        # Two deep water-filled excavation pits on the sandbar + haul road scar
        cv2.ellipse(after, (235, 255), (42, 24), 18, 0, 360, (44, 62, 74), -1)
        cv2.ellipse(after, (235, 255), (48, 30), 18, 0, 360, (218, 198, 162), 6)
        cv2.ellipse(after, (420, 175), (36, 20), -12, 0, 360, (48, 66, 78), -1)
        cv2.line(after, (140, 330), (235, 265), (176, 158, 130), 9)
        cv2.line(after, (420, 175), (520, 110), (176, 158, 130), 8)
    elif variant == "boundary_overlap":
        # Channel-edge sandbar scraping & stockpile mound
        cv2.ellipse(after, (330, 218), (38, 18), -8, 0, 360, (54, 72, 82), -1)
        cv2.rectangle(after, (275, 160), (345, 195), (222, 204, 170), -1)
        cv2.line(after, (295, 160), (315, 75), (172, 155, 128), 7)
    elif variant == "low_seasonal":
        # Minor natural exposed bar accretion along inner bend (no deep pits)
        cv2.ellipse(after, (310, 258), (28, 11), 8, 0, 360, (212, 196, 164), -1)
    elif variant == "critical_cluster":
        # Extensive multi-pit extraction cluster + widened staging pad
        for cx, cy, rx, ry in [(190, 220, 44, 24), (295, 250, 40, 22), (445, 195, 46, 26)]:
            cv2.ellipse(after, (cx, cy), (rx, ry), 10, 0, 360, (42, 58, 70), -1)
            cv2.ellipse(after, (cx, cy), (rx + 7, ry + 7), 10, 0, 360, (224, 204, 166), 5)
        cv2.rectangle(after, (240, 300), (345, 345), (210, 188, 152), -1)
        cv2.line(after, (290, 345), (320, 450), (178, 160, 132), 10)

    before_u8 = np.clip(before, 0, 255).astype(np.uint8)
    after_u8 = np.clip(after, 0, 255).astype(np.uint8)
    return before_u8, after_u8


def _delete_demo_data(db: Session) -> None:
    """Delete only demo rows. Live observations, detections and zones are kept."""
    demo_det_ids = [
        row[0] for row in db.query(DetectionRecord.id).filter(DetectionRecord.is_demo.is_(True)).all()
    ]
    demo_alert_ids = [
        row[0]
        for row in db.query(AlertNotification.id).filter(AlertNotification.is_demo.is_(True)).all()
    ]
    if demo_det_ids:
        alert_ids_for_demo = [
            row[0]
            for row in db.query(AlertNotification.id)
            .filter(AlertNotification.detection_id.in_(demo_det_ids))
            .all()
        ]
        demo_alert_ids = sorted(set(demo_alert_ids) | set(alert_ids_for_demo))
    if demo_alert_ids:
        db.query(NotificationDelivery).filter(
            NotificationDelivery.alert_id.in_(demo_alert_ids)
        ).delete(synchronize_session=False)
    if demo_det_ids:
        db.query(InspectionLog).filter(InspectionLog.detection_id.in_(demo_det_ids)).delete(
            synchronize_session=False
        )
        db.query(AlertNotification).filter(
            AlertNotification.detection_id.in_(demo_det_ids)
        ).delete(synchronize_session=False)
    db.query(AlertNotification).filter(AlertNotification.is_demo.is_(True)).delete(
        synchronize_session=False
    )
    db.query(AlertRecipient).filter(AlertRecipient.is_demo.is_(True)).delete(
        synchronize_session=False
    )
    db.query(DetectionRecord).filter(DetectionRecord.is_demo.is_(True)).delete(
        synchronize_session=False
    )
    db.query(EnvironmentalMetric).filter(EnvironmentalMetric.is_demo.is_(True)).delete(
        synchronize_session=False
    )
    db.query(SatelliteObservation).filter(SatelliteObservation.is_demo.is_(True)).delete(
        synchronize_session=False
    )
    db.query(MiningZone).filter(MiningZone.is_demo.is_(True)).delete(synchronize_session=False)

    # Remove demo stretches only when no live rows still point at them.
    for stretch in db.query(RiverStretch).filter(RiverStretch.is_demo.is_(True)).all():
        has_live = (
            db.query(DetectionRecord)
            .filter(DetectionRecord.river_stretch_id == stretch.id)
            .count()
            + db.query(SatelliteObservation)
            .filter(SatelliteObservation.river_stretch_id == stretch.id)
            .count()
            + db.query(EnvironmentalMetric)
            .filter(EnvironmentalMetric.river_stretch_id == stretch.id)
            .count()
        )
        if has_live == 0:
            db.delete(stretch)
    # Old non-Tamil-Nadu demo stretches from earlier builds.
    db.query(RiverStretch).filter(RiverStretch.state != "Tamil Nadu").delete(
        synchronize_session=False
    )
    db.commit()


def seed_demo_data(db: Session, storage_dir: Path, force: bool = False) -> None:
    """Populate database with consistent, clearly labelled demonstration data.

    Demo rows are replaced. Live rows created by real analysis are never deleted.
    """
    legacy_rows = db.query(RiverStretch).filter(RiverStretch.state != "Tamil Nadu").count()
    demo_stretches = db.query(RiverStretch).filter(RiverStretch.is_demo.is_(True)).count()
    demo_recipients = db.query(AlertRecipient).filter(AlertRecipient.is_demo.is_(True)).count()
    demo_alerts = db.query(AlertNotification).filter(AlertNotification.is_demo.is_(True)).count()
    missing_demo_rows = demo_stretches == 0 or demo_recipients == 0 or demo_alerts == 0
    if not force and legacy_rows == 0 and not missing_demo_rows:
        return

    _delete_demo_data(db)

    images_dir = storage_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    # 1. River Stretches (clearly labelled demonstration corridors)
    stretches_spec = [
        {
            "code": "RS-KAV-01",
            "name": "Kaveri River — Erode Sandbar Corridor (SYNTHETIC DEMO)",
            "river_name": "Kaveri River",
            "district": "Erode",
            "state": "Tamil Nadu",
            "length_km": 18.4,
            "monitored_area_sq_km": 24.6,
            "center_lat": 11.341,
            "center_lng": 77.717,
            "geometry_geojson": {
                "type": "LineString",
                "coordinates": [[77.690, 11.330], [77.705, 11.337], [77.717, 11.341], [77.730, 11.348], [77.744, 11.356]],
            },
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[77.682, 11.326], [77.712, 11.347], [77.750, 11.362], [77.756, 11.351], [77.717, 11.330], [77.680, 11.316], [77.682, 11.326]]],
            },
            "description": "Synthetic Tamil Nadu demonstration corridor representing an alluvial sandbar reach near Erode. Not a real incident.",
            "variant": "high_excavation",
            "before_date": "2026-01-12",
            "after_date": "2026-03-18",
            "det_lat": 11.344,
            "det_lng": 77.720,
            "det_location": "Erode North Bar Cluster (SYNTHETIC DEMO)",
            "channel_dist_m": 65.0,
            "repeated_obs": 3,
            "hist_count": 3,
            "status": "Field verification required",
        },
        {
            "code": "RS-KAV-02",
            "name": "Kaveri River — Karur Floodplain Reach (SYNTHETIC DEMO)",
            "river_name": "Kaveri River",
            "district": "Karur",
            "state": "Tamil Nadu",
            "length_km": 14.2,
            "monitored_area_sq_km": 17.8,
            "center_lat": 10.960,
            "center_lng": 78.078,
            "geometry_geojson": {
                "type": "LineString",
                "coordinates": [[78.055, 10.980], [78.065, 10.970], [78.078, 10.960], [78.090, 10.948], [78.102, 10.936]],
            },
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[78.048, 10.986], [78.076, 10.966], [78.108, 10.930], [78.116, 10.938], [78.082, 10.972], [78.054, 10.994], [78.048, 10.986]]],
            },
            "description": "Synthetic Tamil Nadu demonstration reach for bank-edge disturbance near Karur. Not a real incident.",
            "variant": "boundary_overlap",
            "before_date": "2026-01-20",
            "after_date": "2026-03-22",
            "det_lat": 10.963,
            "det_lng": 78.080,
            "det_location": "Karur East Meander Edge (SYNTHETIC DEMO)",
            "channel_dist_m": 110.0,
            "repeated_obs": 2,
            "hist_count": 2,
            "status": "Under review",
        },
        {
            "code": "RS-VAI-03",
            "name": "Vaigai River — Madurai Urban Reach (SYNTHETIC DEMO)",
            "river_name": "Vaigai River",
            "district": "Madurai",
            "state": "Tamil Nadu",
            "length_km": 16.0,
            "monitored_area_sq_km": 20.1,
            "center_lat": 9.925,
            "center_lng": 78.120,
            "geometry_geojson": {
                "type": "LineString",
                "coordinates": [[78.108, 9.965], [78.114, 9.945], [78.120, 9.925], [78.126, 9.905], [78.132, 9.885]],
            },
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[78.100, 9.970], [78.118, 9.930], [78.138, 9.880], [78.146, 9.886], [78.126, 9.928], [78.108, 9.976], [78.100, 9.970]]],
            },
            "description": "Synthetic Tamil Nadu demonstration reach comparing seasonal bar shift with a demo lease near Madurai.",
            "variant": "low_seasonal",
            "before_date": "2026-01-08",
            "after_date": "2026-03-14",
            "det_lat": 9.927,
            "det_lng": 78.122,
            "det_location": "Madurai Permitted Bar (SYNTHETIC DEMO)",
            "channel_dist_m": 180.0,
            "repeated_obs": 1,
            "hist_count": 0,
            "status": "Verified by authorized reviewer",
        },
        {
            "code": "RS-TAM-04",
            "name": "Tamiraparani River — Tirunelveli Sensitive Buffer (SYNTHETIC DEMO)",
            "river_name": "Tamiraparani River",
            "district": "Tirunelveli",
            "state": "Tamil Nadu",
            "length_km": 21.5,
            "monitored_area_sq_km": 28.4,
            "center_lat": 8.730,
            "center_lng": 77.700,
            "geometry_geojson": {
                "type": "LineString",
                "coordinates": [[77.670, 8.745], [77.685, 8.735], [77.700, 8.730], [77.715, 8.720], [77.730, 8.708]],
            },
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[77.662, 8.750], [77.698, 8.734], [77.736, 8.702], [77.744, 8.712], [77.704, 8.742], [77.668, 8.758], [77.662, 8.750]]],
            },
            "description": "Synthetic Tamil Nadu demonstration riparian buffer near Tirunelveli for multi-pit change scenarios. Not a real incident.",
            "variant": "critical_cluster",
            "before_date": "2026-01-15",
            "after_date": "2026-03-25",
            "det_lat": 8.732,
            "det_lng": 77.704,
            "det_location": "Tirunelveli South Ravine Bar (SYNTHETIC DEMO)",
            "channel_dist_m": 45.0,
            "repeated_obs": 4,
            "hist_count": 4,
            "status": "Newly detected",
        },
    ]

    # 2. Synthetic Demonstration Mining Permission Zones
    zones_spec = [
        {
            "zone_code": "MZ-DEMO-TN-KAV-01",
            "name": "Erode Approved Demo Lease (Synthetic)",
            "river_name": "Kaveri River",
            "district": "Erode",
            "permit_status": "approved_demo",
            "valid_from": "2025-10-01",
            "valid_until": "2027-09-30",
            "max_depth_m": 2.5,
            "area_ha": 19.4,
            "geometry_geojson": {
                "type": "Polygon",
                "coordinates": [[[77.712, 11.339], [77.728, 11.339], [77.728, 11.349], [77.712, 11.349], [77.712, 11.339]]],
            },
            "source_note": "Synthetic Tamil Nadu demonstration polygon. Not an official government lease record.",
        },
        {
            "zone_code": "MZ-DEMO-TN-KAV-02",
            "name": "Karur Buffer Demo Zone (Expired Permit)",
            "river_name": "Kaveri River",
            "district": "Karur",
            "permit_status": "expired_demo",
            "valid_from": "2023-11-01",
            "valid_until": "2025-06-30",
            "max_depth_m": 2.0,
            "area_ha": 14.2,
            "geometry_geojson": {
                "type": "Polygon",
                "coordinates": [[[78.074, 10.958], [78.086, 10.958], [78.086, 10.968], [78.074, 10.968], [78.074, 10.958]]],
            },
            "source_note": "Synthetic Tamil Nadu demonstration polygon representing an expired permit boundary.",
        },
        {
            "zone_code": "MZ-DEMO-TN-VAI-03",
            "name": "Madurai Approved Demo Lease (Synthetic)",
            "river_name": "Vaigai River",
            "district": "Madurai",
            "permit_status": "approved_demo",
            "valid_from": "2025-11-15",
            "valid_until": "2027-05-30",
            "max_depth_m": 2.0,
            "area_ha": 22.8,
            "geometry_geojson": {
                "type": "Polygon",
                "coordinates": [[[78.116, 9.923], [78.128, 9.923], [78.128, 9.931], [78.116, 9.931], [78.116, 9.923]]],
            },
            "source_note": "Synthetic Tamil Nadu demonstration polygon. Not an official government lease record.",
        },
    ]

    db_zones: List[MiningZone] = []
    for z in zones_spec:
        mz = MiningZone(
            zone_code=z["zone_code"],
            name=z["name"],
            river_name=z["river_name"],
            district=z["district"],
            permit_status=z["permit_status"],
            valid_from=z["valid_from"],
            valid_until=z["valid_until"],
            max_depth_m=z["max_depth_m"],
            area_ha=z["area_ha"],
            geometry_geojson=json.dumps(z["geometry_geojson"]),
            source_note=z["source_note"],
            is_demo=True,
        )
        db.add(mz)
        db_zones.append(mz)
    db.flush()

    # 3. Placeholder notification recipients. These are reserved example domains
    # and a placeholder phone number; none belong to a government authority.
    recipient_specs = [
        {
            "recipient_code": "RC-DEMO-SMS-01",
            "display_name": "Demo SMS Desk (Placeholder)",
            "role": "Demonstration Recipient",
            "channel": "sms",
            "phone_number": "+910000000000",
            "email": None,
            "district": None,
        },
        {
            "recipient_code": "RC-DEMO-EMAIL-01",
            "display_name": "Demo Email Desk (Placeholder)",
            "role": "Demonstration Recipient",
            "channel": "email",
            "phone_number": None,
            "email": "sandshield.demo@example.invalid",
            "district": None,
        },
    ]
    db_recipients: List[AlertRecipient] = []
    for spec in recipient_specs:
        recipient = AlertRecipient(**spec, is_active=True, is_demo=True)
        db.add(recipient)
        db_recipients.append(recipient)
    db.flush()

    detector = BaselineCVChangeDetector()

    for idx, spec in enumerate(stretches_spec, start=1):
        rs = db.query(RiverStretch).filter(RiverStretch.code == spec["code"]).first()
        if rs is None:
            rs = RiverStretch(
                code=spec["code"],
                name=spec["name"],
                river_name=spec["river_name"],
                district=spec["district"],
                state=spec["state"],
                length_km=spec["length_km"],
                monitored_area_sq_km=spec["monitored_area_sq_km"],
                center_lat=spec["center_lat"],
                center_lng=spec["center_lng"],
                geometry_geojson=json.dumps(spec["geometry_geojson"]),
                boundary_geojson=json.dumps(spec["boundary_geojson"]),
                description=spec["description"],
                is_demo=True,
            )
            db.add(rs)
            db.flush()

        # Generate and save synthetic satellite imagery
        before_arr, after_arr = _generate_river_scene(seed=100 + idx * 17, variant=spec["variant"])
        before_obs_file = f"demo_{spec['code'].lower()}_before.png"
        after_obs_file = f"demo_{spec['code'].lower()}_after.png"
        Image.fromarray(before_arr).save(images_dir / before_obs_file, format="PNG")
        Image.fromarray(after_arr).save(images_dir / after_obs_file, format="PNG")

        obs_before = SatelliteObservation(
            obs_code=f"OBS-{spec['code']}-T1",
            river_stretch_id=rs.id,
            sensor="Synthetic Sentinel-2 L2A Proxy (10m Demo)",
            acquisition_date=spec["before_date"],
            cloud_cover_pct=2.4,
            resolution_m=10.0,
            image_filename=before_obs_file,
            width_px=640,
            height_px=480,
            data_source="SandShield Synthetic Demo Generator (Modeled on Copernicus Sentinel-2 RGB Spec)",
            is_demo=True,
        )
        obs_after = SatelliteObservation(
            obs_code=f"OBS-{spec['code']}-T2",
            river_stretch_id=rs.id,
            sensor="Synthetic Sentinel-2 L2A Proxy (10m Demo)",
            acquisition_date=spec["after_date"],
            cloud_cover_pct=3.1,
            resolution_m=10.0,
            image_filename=after_obs_file,
            width_px=640,
            height_px=480,
            data_source="SandShield Synthetic Demo Generator (Modeled on Copernicus Sentinel-2 RGB Spec)",
            is_demo=True,
        )
        db.add_all([obs_before, obs_after])
        db.flush()

        # Run the actual Baseline CV Detector so overlays, heatmaps, and areas are computed authentically
        before_bytes = (images_dir / before_obs_file).read_bytes()
        after_bytes = (images_dir / after_obs_file).read_bytes()
        cv_res = detector.analyze(before_bytes, after_bytes, images_dir, gsd_meters=10.0, sensitivity=0.55)

        perm_res = verify_location_against_zones(spec["det_lat"], spec["det_lng"], db_zones, radius_m=220.0)
        risk_res = compute_explainable_risk(
            change_area_m2=cv_res.estimated_area_m2,
            repeated_observations=spec["repeated_obs"],
            distance_from_channel_m=spec["channel_dist_m"],
            permission_status=perm_res["status"],
            historical_suspicious_count=spec["hist_count"],
            statistical_confidence=cv_res.statistical_confidence,
            cloud_glint_pct=cv_res.validation.cloud_glint_pct,
        )

        det = DetectionRecord(
            detection_code=f"DET-2026-00{idx}",
            river_stretch_id=rs.id,
            location_name=spec["det_location"],
            river_name=spec["river_name"],
            district=spec["district"],
            latitude=spec["det_lat"],
            longitude=spec["det_lng"],
            before_date=spec["before_date"],
            after_date=spec["after_date"],
            change_area_m2=cv_res.estimated_area_m2,
            exposed_sand_delta_pct=cv_res.exposed_sand_delta_pct,
            confidence_score=cv_res.statistical_confidence,
            risk_score=risk_res.risk_score,
            risk_category=risk_res.risk_category,
            permission_status=perm_res["status"],
            matched_zone_code=perm_res["matched_zone_code"],
            inspection_status=spec["status"],
            methodology=cv_res.methodology,
            factor_breakdown_json=json.dumps([f.model_dump() for f in risk_res.factors]),
            uncertainty_notes=(
                " ".join(cv_res.limitations + risk_res.uncertainty_indicators)
                + " SYNTHETIC DEMO RECORD — not a verified real-world incident."
            ),
            regions_json=json.dumps(cv_res.regions),
            before_image_file=cv_res.before_filename,
            after_image_file=cv_res.after_filename,
            overlay_image_file=cv_res.overlay_filename,
            heatmap_image_file=cv_res.heatmap_filename,
            summary=f"[SYNTHETIC DEMO RECORD — NOT A VERIFIED INCIDENT] {cv_res.summary}",
            is_demo=True,
        )
        db.add(det)
        db.flush()

        db.add(
            InspectionLog(
                detection_id=det.id,
                previous_status=None,
                new_status=spec["status"],
                reviewer_role="Demo System Triage Queue",
                notes="Initial baseline CV detection seeded for the Tamil Nadu synthetic demonstration workflow.",
            )
        )

        # 5. Pre-reviewed sample alerts. Delivery is never simulated as sent.
        if idx <= 3:
            demo_severity = settings_service.severity_from_score(
                risk_res.risk_score, settings_service.DEFAULT_ALERT_THRESHOLDS
            )
            alert = AlertNotification(
                alert_code=f"ALT-DEMO-TN-{idx:02d}",
                detection_id=det.id,
                district=spec["district"],
                latitude=spec["det_lat"],
                longitude=spec["det_lng"],
                severity=demo_severity,
                risk_score=risk_res.risk_score,
                detection_date=spec["after_date"],
                evidence_url=f"/api/evidence/{det.id}/pdf",
                summary=(
                    f"[SYNTHETIC DEMO RECORD — NOT A VERIFIED INCIDENT] "
                    f"{spec['det_location']} · {demo_severity.upper()} priority · "
                    f"risk {risk_res.risk_score:.1f}/100."
                ),
                approval_status="approved",
                approved_by="Demo System Triage Queue",
                approved_at=datetime.now(timezone.utc),
                created_by="Demo System Triage Queue",
                is_demo=True,
            )
            db.add(alert)
            db.flush()
            for recipient in db_recipients:
                db.add(
                    NotificationDelivery(
                        alert_id=alert.id,
                        recipient_id=recipient.id,
                        channel=recipient.channel,
                        recipient_label=notification_service.recipient_label(recipient),
                        delivery_status=notification_service.DEMO_NOT_SENT,
                        provider_detail=notification_service.notification_text(alert),
                        provider_reference=None,
                        sent_at=None,
                    )
                )

        # Environmental remote-observation indicator series (5 dates per river stretch)
        dates = ["2025-11-15", "2025-12-18", "2026-01-15", "2026-02-18", "2026-03-20"]
        base_sand = 42.0 + idx * 14.0
        for t_idx, obs_dt in enumerate(dates):
            drift = 1.0 + (0.14 * t_idx if spec["variant"] != "low_seasonal" else 0.03 * t_idx)
            db.add(
                EnvironmentalMetric(
                    river_stretch_id=rs.id,
                    observation_date=obs_dt,
                    exposed_sand_ha=round(base_sand * drift, 1),
                    channel_shift_m=round(3.5 + t_idx * (3.8 if spec["variant"] != "low_seasonal" else 0.9), 1),
                    bank_erosion_index=round(min(95.0, 28.0 + idx * 9.0 + t_idx * (6.2 if spec["variant"] != "low_seasonal" else 1.4)), 1),
                    turbidity_proxy=round(0.24 + t_idx * (0.06 if spec["variant"] != "low_seasonal" else 0.01), 2),
                    vegetation_loss_ha=round(0.6 + t_idx * (1.3 if spec["variant"] != "low_seasonal" else 0.2), 1),
                    indicator_note="Remotely observed demonstration indicator (not ground-truth ecological survey).",
                    is_demo=True,
                )
            )

    db.commit()
