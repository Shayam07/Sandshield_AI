import json
from pathlib import Path
from typing import Dict, List, Tuple

import cv2
import numpy as np
from PIL import Image
from sqlalchemy.orm import Session

from app.db.models import (
    DetectionRecord,
    EnvironmentalMetric,
    InspectionLog,
    MiningZone,
    RiverStretch,
    SatelliteObservation,
)
from app.services.change_detection import BaselineCVChangeDetector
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


def seed_demo_data(db: Session, storage_dir: Path, force: bool = False) -> None:
    """Populate database with consistent, clearly labelled demonstration data."""
    if not force and db.query(RiverStretch).count() > 0:
        return

    if force:
        db.query(InspectionLog).delete()
        db.query(DetectionRecord).delete()
        db.query(EnvironmentalMetric).delete()
        db.query(SatelliteObservation).delete()
        db.query(MiningZone).delete()
        db.query(RiverStretch).delete()
        db.commit()

    images_dir = storage_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    # 1. River Stretches (clearly labelled demonstration corridors)
    stretches_spec = [
        {
            "code": "RS-SON-01",
            "name": "Son River — Koelwar Sandbar Corridor (DEMO)",
            "river_name": "Son River",
            "district": "Bhojpur",
            "state": "Bihar",
            "length_km": 18.4,
            "monitored_area_sq_km": 24.6,
            "center_lat": 25.574,
            "center_lng": 84.792,
            "geometry_geojson": {
                "type": "LineString",
                "coordinates": [[84.745, 25.522], [84.768, 25.548], [84.792, 25.574], [84.812, 25.603], [84.835, 25.631]],
            },
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[84.736, 25.524], [84.782, 25.581], [84.826, 25.636], [84.844, 25.626], [84.801, 25.569], [84.754, 25.517], [84.736, 25.524]]],
            },
            "description": "Demonstration alluvial sandbar stretch along the lower Son River corridor.",
            "variant": "high_excavation",
            "before_date": "2026-01-12",
            "after_date": "2026-03-18",
            "det_lat": 25.579,
            "det_lng": 84.795,
            "det_location": "Koelwar North Bar Cluster (DEMO)",
            "channel_dist_m": 65.0,
            "repeated_obs": 3,
            "hist_count": 3,
            "status": "Field verification required",
        },
        {
            "code": "RS-YAM-02",
            "name": "Yamuna River — Baghpat Floodplain Reach (DEMO)",
            "river_name": "Yamuna River",
            "district": "Baghpat",
            "state": "Uttar Pradesh",
            "length_km": 14.2,
            "monitored_area_sq_km": 17.8,
            "center_lat": 28.948,
            "center_lng": 77.212,
            "geometry_geojson": {
                "type": "LineString",
                "coordinates": [[77.201, 28.995], [77.208, 28.971], [77.212, 28.948], [77.219, 28.923], [77.226, 28.901]],
            },
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[77.192, 28.995], [77.204, 28.948], [77.218, 28.900], [77.235, 28.903], [77.221, 28.949], [77.210, 28.996], [77.192, 28.995]]],
            },
            "description": "Demonstration meandering floodplain stretch monitored for bank-edge disturbance.",
            "variant": "boundary_overlap",
            "before_date": "2026-01-20",
            "after_date": "2026-03-22",
            "det_lat": 28.951,
            "det_lng": 77.214,
            "det_location": "Baghpat East Meander Edge (DEMO)",
            "channel_dist_m": 110.0,
            "repeated_obs": 2,
            "hist_count": 2,
            "status": "Under review",
        },
        {
            "code": "RS-NAR-03",
            "name": "Narmada River — Hoshangabad Midstream Reach (DEMO)",
            "river_name": "Narmada River",
            "district": "Narmadapuram",
            "state": "Madhya Pradesh",
            "length_km": 16.0,
            "monitored_area_sq_km": 20.1,
            "center_lat": 22.762,
            "center_lng": 77.725,
            "geometry_geojson": {
                "type": "LineString",
                "coordinates": [[77.675, 22.752], [77.701, 22.758], [77.725, 22.762], [77.752, 22.769], [77.778, 22.774]],
            },
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[77.673, 22.761], [77.725, 22.771], [77.779, 22.782], [77.781, 22.764], [77.726, 22.753], [77.674, 22.743], [77.673, 22.761]]],
            },
            "description": "Demonstration reach comparing natural seasonal bar shifts against an active demo lease zone.",
            "variant": "low_seasonal",
            "before_date": "2026-01-08",
            "after_date": "2026-03-14",
            "det_lat": 22.762,
            "det_lng": 77.726,
            "det_location": "Hoshangabad Permitted Bar (DEMO)",
            "channel_dist_m": 180.0,
            "repeated_obs": 1,
            "hist_count": 0,
            "status": "Verified by authorized reviewer",
        },
        {
            "code": "RS-CHM-04",
            "name": "Chambal River — Dholpur Sanctuary Buffer (DEMO)",
            "river_name": "Chambal River",
            "district": "Dholpur",
            "state": "Rajasthan",
            "length_km": 21.5,
            "monitored_area_sq_km": 28.4,
            "center_lat": 26.648,
            "center_lng": 77.912,
            "geometry_geojson": {
                "type": "LineString",
                "coordinates": [[77.855, 26.625], [77.884, 26.636], [77.912, 26.648], [77.940, 26.662], [77.968, 26.674]],
            },
            "boundary_geojson": {
                "type": "Polygon",
                "coordinates": [[[77.852, 26.634], [77.910, 26.658], [77.967, 26.683], [77.972, 26.665], [77.915, 26.639], [77.857, 26.616], [77.852, 26.634]]],
            },
            "description": "Demonstration ecologically sensitive buffer corridor monitored for multi-pit sandbar disturbance.",
            "variant": "critical_cluster",
            "before_date": "2026-01-15",
            "after_date": "2026-03-25",
            "det_lat": 26.649,
            "det_lng": 77.914,
            "det_location": "Dholpur South Ravine Bar (DEMO)",
            "channel_dist_m": 45.0,
            "repeated_obs": 4,
            "hist_count": 4,
            "status": "Newly detected",
        },
    ]

    # 2. Synthetic Demonstration Mining Permission Zones
    zones_spec = [
        {
            "zone_code": "MZ-DEMO-SON-01",
            "name": "Son South Approved Demo Lease (Synthetic)",
            "river_name": "Son River",
            "district": "Bhojpur",
            "permit_status": "approved_demo",
            "valid_from": "2025-10-01",
            "valid_until": "2027-09-30",
            "max_depth_m": 2.5,
            "area_ha": 19.4,
            "geometry_geojson": {
                "type": "Polygon",
                "coordinates": [[[84.760, 25.542], [84.772, 25.542], [84.772, 25.552], [84.760, 25.552], [84.760, 25.542]]],
            },
            "source_note": "Synthetic demonstration polygon (not an official government lease record).",
        },
        {
            "zone_code": "MZ-DEMO-YAM-02",
            "name": "Baghpat Buffer Demo Zone (Expired Permit)",
            "river_name": "Yamuna River",
            "district": "Baghpat",
            "permit_status": "expired_demo",
            "valid_from": "2023-11-01",
            "valid_until": "2025-06-30",
            "max_depth_m": 2.0,
            "area_ha": 14.2,
            "geometry_geojson": {
                "type": "Polygon",
                "coordinates": [[[77.209, 28.947], [77.218, 28.947], [77.218, 28.955], [77.209, 28.955], [77.209, 28.947]]],
            },
            "source_note": "Synthetic demonstration polygon representing an expired permit boundary.",
        },
        {
            "zone_code": "MZ-DEMO-NAR-03",
            "name": "Hoshangabad Approved Demo Lease (Synthetic)",
            "river_name": "Narmada River",
            "district": "Narmadapuram",
            "permit_status": "approved_demo",
            "valid_from": "2025-11-15",
            "valid_until": "2027-05-30",
            "max_depth_m": 2.0,
            "area_ha": 22.8,
            "geometry_geojson": {
                "type": "Polygon",
                "coordinates": [[[77.720, 22.757], [77.732, 22.757], [77.732, 22.767], [77.720, 22.767], [77.720, 22.757]]],
            },
            "source_note": "Synthetic demonstration polygon representing an active permit zone.",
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

    detector = BaselineCVChangeDetector()

    for idx, spec in enumerate(stretches_spec, start=1):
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
            uncertainty_notes=" ".join(cv_res.limitations + risk_res.uncertainty_indicators),
            regions_json=json.dumps(cv_res.regions),
            before_image_file=cv_res.before_filename,
            after_image_file=cv_res.after_filename,
            overlay_image_file=cv_res.overlay_filename,
            heatmap_image_file=cv_res.heatmap_filename,
            summary=cv_res.summary,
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
                notes="Initial baseline CV detection seeded for INNOVATHON 2026 demonstration workflow.",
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
