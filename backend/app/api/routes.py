import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db
from app.db.models import (
    DetectionRecord,
    EnvironmentalMetric,
    InspectionLog,
    MiningZone,
    RiverStretch,
    SatelliteObservation,
)
from app.schemas.schemas import (
    SentinelAcquireRequest,
    SentinelAcquireResponse,
    SentinelSceneInfo,
    SentinelStatusOut,
    DetectionOut,
    EnvironmentalMetricOut,
    InspectionLogOut,
    MiningZoneCheckRequest,
    MiningZoneCheckResponse,
    MiningZoneOut,
    OverviewResponse,
    RiskAssessmentOut,
    RiskFactorItem,
    RiskWeights,
    RiverStretchOut,
    SatelliteObservationOut,
    StatusUpdateRequest,
)
from app.services.change_detection import BaselineCVChangeDetector
from app.services.demo_seed import seed_demo_data
from app.services.pdf_service import generate_evidence_pdf
from app.services.permission_service import (
    validate_and_extract_geojson_zones,
    verify_location_against_zones,
)
from app.services.risk_engine import compute_explainable_risk
from app.services import sentinel_service

router = APIRouter()
detector = BaselineCVChangeDetector()

VALID_STATUSES = {
    "Newly detected",
    "Under review",
    "Field verification required",
    "Verified by authorized reviewer",
    "Closed",
}


def _detection_to_out(det: DetectionRecord) -> DetectionOut:
    factors_raw = json.loads(det.factor_breakdown_json) if det.factor_breakdown_json else []
    regions_raw = json.loads(det.regions_json) if det.regions_json else []
    logs = sorted(det.inspection_logs, key=lambda x: x.created_at, reverse=True)
    return DetectionOut(
        id=det.id,
        detection_code=det.detection_code,
        river_stretch_id=det.river_stretch_id,
        location_name=det.location_name,
        river_name=det.river_name,
        district=det.district,
        latitude=det.latitude,
        longitude=det.longitude,
        before_date=det.before_date,
        after_date=det.after_date,
        change_area_m2=det.change_area_m2,
        exposed_sand_delta_pct=det.exposed_sand_delta_pct,
        confidence_score=det.confidence_score,
        risk_score=det.risk_score,
        risk_category=det.risk_category,
        permission_status=det.permission_status,
        matched_zone_code=det.matched_zone_code,
        inspection_status=det.inspection_status,
        methodology=det.methodology,
        factor_breakdown=[RiskFactorItem(**f) for f in factors_raw],
        uncertainty_notes=det.uncertainty_notes,
        regions=regions_raw,
        before_image_url=f"/api/media/images/{det.before_image_file}",
        after_image_url=f"/api/media/images/{det.after_image_file}",
        overlay_image_url=f"/api/media/images/{det.overlay_image_file}",
        heatmap_image_url=f"/api/media/images/{det.heatmap_image_file}",
        summary=det.summary,
        is_demo=det.is_demo,
        created_at=det.created_at,
        updated_at=det.updated_at,
        inspection_logs=[
            InspectionLogOut(
                id=l.id,
                previous_status=l.previous_status,
                new_status=l.new_status,
                reviewer_role=l.reviewer_role,
                notes=l.notes,
                created_at=l.created_at,
            )
            for l in logs
        ],
    )


@router.get("/api/media/images/{filename}")
def get_media_image(filename: str):
    # Prevent path traversal
    safe_name = Path(filename).name
    if safe_name != filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    file_path = settings.storage_path / "images" / safe_name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(file_path, media_type="image/png")


@router.get("/api/overview", response_model=OverviewResponse)
def get_overview(
    river: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    risk_category: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    stretches_q = db.query(RiverStretch)
    det_q = db.query(DetectionRecord)

    if river:
        stretches_q = stretches_q.filter(RiverStretch.river_name == river)
        det_q = det_q.filter(DetectionRecord.river_name == river)
    if district:
        stretches_q = stretches_q.filter(RiverStretch.district == district)
        det_q = det_q.filter(DetectionRecord.district == district)
    if risk_category:
        det_q = det_q.filter(DetectionRecord.risk_category == risk_category.lower())
    if date_from:
        det_q = det_q.filter(DetectionRecord.after_date >= date_from)
    if date_to:
        det_q = det_q.filter(DetectionRecord.after_date <= date_to)

    stretches = stretches_q.all()
    detections = det_q.order_by(DetectionRecord.risk_score.desc(), DetectionRecord.created_at.desc()).all()

    all_stretches = db.query(RiverStretch).all()
    available_rivers = sorted({s.river_name for s in all_stretches})
    available_districts = sorted({s.district for s in all_stretches})

    risk_counts = {"low": 0, "medium": 0, "high": 0, "critical": 0}
    status_counts: Dict[str, int] = {}
    for d in detections:
        risk_counts[d.risk_category] = risk_counts.get(d.risk_category, 0) + 1
        status_counts[d.inspection_status] = status_counts.get(d.inspection_status, 0) + 1

    risk_distribution = [
        {"category": k.capitalize(), "key": k, "count": v}
        for k, v in risk_counts.items()
    ]
    status_distribution = [{"status": k, "count": v} for k, v in status_counts.items()]

    recent_logs_rows = (
        db.query(InspectionLog)
        .order_by(InspectionLog.created_at.desc())
        .limit(8)
        .all()
    )
    recent_logs = []
    for log in recent_logs_rows:
        det = db.query(DetectionRecord).filter(DetectionRecord.id == log.detection_id).first()
        recent_logs.append(
            {
                "id": log.id,
                "detection_id": log.detection_id,
                "detection_code": det.detection_code if det else "N/A",
                "location_name": det.location_name if det else "Unknown",
                "new_status": log.new_status,
                "reviewer_role": log.reviewer_role,
                "notes": log.notes,
                "created_at": log.created_at.isoformat(),
            }
        )

    return OverviewResponse(
        demo_mode=settings.DEMO_MODE,
        disclaimer=settings.DISCLAIMER_TEXT,
        monitored_stretches_count=len(stretches),
        suspicious_detections_count=len(detections),
        high_priority_count=sum(1 for d in detections if d.risk_category in {"high", "critical"}),
        pending_verifications_count=sum(
            1 for d in detections if d.inspection_status in {"Newly detected", "Under review", "Field verification required"}
        ),
        total_monitored_area_sq_km=round(sum(s.monitored_area_sq_km for s in stretches), 2),
        total_detected_change_ha=round(sum(d.change_area_m2 for d in detections) / 10000.0, 2),
        risk_distribution=risk_distribution,
        status_distribution=status_distribution,
        recent_detections=[_detection_to_out(d) for d in detections[:10]],
        recent_logs=recent_logs,
        available_rivers=available_rivers,
        available_districts=available_districts,
    )


@router.get("/api/rivers", response_model=List[RiverStretchOut])
def list_rivers(db: Session = Depends(get_db)):
    stretches = db.query(RiverStretch).order_by(RiverStretch.id.asc()).all()
    result: List[RiverStretchOut] = []
    for s in stretches:
        dets = db.query(DetectionRecord).filter(DetectionRecord.river_stretch_id == s.id).all()
        result.append(
            RiverStretchOut(
                id=s.id,
                code=s.code,
                name=s.name,
                river_name=s.river_name,
                district=s.district,
                state=s.state,
                length_km=s.length_km,
                monitored_area_sq_km=s.monitored_area_sq_km,
                center_lat=s.center_lat,
                center_lng=s.center_lng,
                geometry_geojson=json.loads(s.geometry_geojson),
                boundary_geojson=json.loads(s.boundary_geojson) if s.boundary_geojson else None,
                description=s.description,
                is_demo=s.is_demo,
                detection_count=len(dets),
                high_priority_count=sum(1 for d in dets if d.risk_category in {"high", "critical"}),
            )
        )
    return result


@router.get("/api/observations", response_model=List[SatelliteObservationOut])
def list_observations(
    river_stretch_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(SatelliteObservation)
    if river_stretch_id is not None:
        q = q.filter(SatelliteObservation.river_stretch_id == river_stretch_id)
    rows = q.order_by(SatelliteObservation.river_stretch_id.asc(), SatelliteObservation.acquisition_date.asc()).all()
    return [
        SatelliteObservationOut(
            id=o.id,
            obs_code=o.obs_code,
            river_stretch_id=o.river_stretch_id,
            sensor=o.sensor,
            acquisition_date=o.acquisition_date,
            cloud_cover_pct=o.cloud_cover_pct,
            resolution_m=o.resolution_m,
            image_url=f"/api/media/images/{o.image_filename}",
            width_px=o.width_px,
            height_px=o.height_px,
            bbox_geojson=json.loads(o.bbox_geojson) if o.bbox_geojson else None,
            data_source=o.data_source,
            is_demo=o.is_demo,
        )
        for o in rows
    ]


@router.get("/api/satellite/status", response_model=SentinelStatusOut)
def satellite_status():
    status = sentinel_service.credential_status()
    return SentinelStatusOut(**status, demo_mode=settings.DEMO_MODE)


@router.post("/api/satellite/acquire", response_model=SentinelAcquireResponse)
def acquire_sentinel_observations(
    payload: SentinelAcquireRequest,
    db: Session = Depends(get_db),
):
    """Fetch a real Sentinel-2 L2A before/after pair and store both as observations.

    No API key is needed: the public AWS Open Data mirror of Sentinel-2 L2A is used
    unless Copernicus Data Space credentials are set.
    """
    stretch = db.query(RiverStretch).filter(RiverStretch.id == payload.river_stretch_id).first()
    if not stretch:
        raise HTTPException(status_code=404, detail="River stretch not found.")

    windows = [
        (payload.before_from, payload.before_to, "T1"),
        (payload.after_from, payload.after_to, "T2"),
    ]
    for start, end, label in windows:
        try:
            d_start = _parse_iso_date(start)
            d_end = _parse_iso_date(end)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=f"{label} dates must use YYYY-MM-DD.") from exc
        if d_start > d_end:
            raise HTTPException(status_code=400, detail=f"{label} start date is after its end date.")

    bbox = sentinel_service.bbox_from_center(stretch.center_lat, stretch.center_lng, payload.size_km)
    images_dir = settings.storage_path / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    scenes: List[SentinelSceneInfo] = []
    created: List[SatelliteObservationOut] = []
    for start, end, label in windows:
        try:
            png_bytes, meta = sentinel_service.fetch_true_colour(
                bbox=bbox,
                date_from=start,
                date_to=end,
                width=512,
                height=512,
                max_cloud=payload.max_cloud_pct,
            )
        except sentinel_service.SentinelNotConfigured as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except sentinel_service.SentinelFetchError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc

        run_id = uuid.uuid4().hex[:8]
        filename = f"s2_{stretch.code.lower()}_{label}_{run_id}.png"
        (images_dir / filename).write_bytes(png_bytes)

        obs = SatelliteObservation(
            obs_code=f"OBS-S2-{stretch.code}-{meta['acquisition_date']}-{run_id.upper()}",
            river_stretch_id=stretch.id,
            sensor=meta.get("sensor") or sentinel_service.SENSOR_LABEL,
            acquisition_date=meta["acquisition_date"],
            cloud_cover_pct=meta["cloud_cover_pct"],
            resolution_m=sentinel_service.RESOLUTION_M,
            image_filename=filename,
            width_px=512,
            height_px=512,
            bbox_geojson=json.dumps(
                {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [bbox[0], bbox[1]],
                            [bbox[2], bbox[1]],
                            [bbox[2], bbox[3]],
                            [bbox[0], bbox[3]],
                            [bbox[0], bbox[1]],
                        ]
                    ],
                }
            ),
            data_source=meta.get("data_source") or sentinel_service.DATA_SOURCE_LABEL,
            is_demo=False,
        )
        db.add(obs)
        db.flush()
        created.append(
            SatelliteObservationOut(
                id=obs.id,
                obs_code=obs.obs_code,
                river_stretch_id=obs.river_stretch_id,
                sensor=obs.sensor,
                acquisition_date=obs.acquisition_date,
                cloud_cover_pct=obs.cloud_cover_pct,
                resolution_m=obs.resolution_m,
                image_url=f"/api/media/images/{obs.image_filename}",
                width_px=obs.width_px,
                height_px=obs.height_px,
                bbox_geojson=json.loads(obs.bbox_geojson) if obs.bbox_geojson else None,
                data_source=obs.data_source,
                is_demo=obs.is_demo,
            )
        )
        scenes.append(
            SentinelSceneInfo(
                scene_id=meta["scene_id"],
                acquisition_date=meta["acquisition_date"],
                cloud_cover_pct=meta["cloud_cover_pct"],
                bbox=bbox,
                window=[start, end],
                scene_found_by_catalog=meta["scene_found_by_catalog"],
            )
        )

    db.commit()

    limitations = [
        "True-colour surface reflectance only; no atmospheric correction beyond the L2A product.",
        "Cloud cover above the requested limit can hide the river corridor and suppress change signals.",
        "A satellite-derived change is an alert for investigation, not proof of illegal extraction.",
    ]
    if not all(s.scene_found_by_catalog for s in scenes):
        limitations.append(
            "The catalogue found no low-cloud scene for at least one window; the least-cloudy "
            "mosaic in that window was used and may include cloud or haze."
        )

    return SentinelAcquireResponse(
        provider=sentinel_service.credential_status()["provider"],
        live_source=sentinel_service.credential_status()["live_source"],
        observations=created,
        scenes=scenes,
        limitations=limitations,
    )


def _parse_iso_date(value: str):
    from datetime import date

    return date.fromisoformat(value)


@router.get("/api/mining-zones", response_model=List[MiningZoneOut])
def list_mining_zones(db: Session = Depends(get_db)):
    zones = db.query(MiningZone).order_by(MiningZone.id.asc()).all()
    return [
        MiningZoneOut(
            id=z.id,
            zone_code=z.zone_code,
            name=z.name,
            river_name=z.river_name,
            district=z.district,
            permit_status=z.permit_status,
            valid_from=z.valid_from,
            valid_until=z.valid_until,
            max_depth_m=z.max_depth_m,
            area_ha=z.area_ha,
            geometry_geojson=json.loads(z.geometry_geojson),
            source_note=z.source_note,
            is_demo=z.is_demo,
        )
        for z in zones
    ]


@router.post("/api/mining-zones/upload", response_model=List[MiningZoneOut])
async def upload_mining_zones(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith((".geojson", ".json")):
        raise HTTPException(status_code=400, detail="Please upload a valid .geojson or .json file.")
    raw_bytes = await file.read()
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail=f"File exceeds maximum allowed size ({settings.MAX_UPLOAD_MB} MB).")
    try:
        payload = json.loads(raw_bytes.decode("utf-8"))
        extracted = validate_and_extract_geojson_zones(payload)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=400, detail="Uploaded file is not valid UTF-8 JSON.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    created: List[MiningZoneOut] = []
    for item in extracted:
        code = f"MZ-UPL-{uuid.uuid4().hex[:6].upper()}"
        mz = MiningZone(
            zone_code=code,
            name=item["name"],
            river_name=item["river_name"],
            district=item["district"],
            permit_status=item["permit_status"],
            valid_from=item["valid_from"],
            valid_until=item["valid_until"],
            max_depth_m=item["max_depth_m"],
            area_ha=item["area_ha"],
            geometry_geojson=json.dumps(item["geometry_geojson"]),
            source_note=item["source_note"],
            is_demo=False,
        )
        db.add(mz)
        db.flush()
        created.append(
            MiningZoneOut(
                id=mz.id,
                zone_code=mz.zone_code,
                name=mz.name,
                river_name=mz.river_name,
                district=mz.district,
                permit_status=mz.permit_status,
                valid_from=mz.valid_from,
                valid_until=mz.valid_until,
                max_depth_m=mz.max_depth_m,
                area_ha=mz.area_ha,
                geometry_geojson=item["geometry_geojson"],
                source_note=mz.source_note,
                is_demo=mz.is_demo,
            )
        )
    db.commit()
    return created


@router.post("/api/mining-zones/check", response_model=MiningZoneCheckResponse)
def check_mining_permission(req: MiningZoneCheckRequest, db: Session = Depends(get_db)):
    q = db.query(MiningZone)
    if req.river_name:
        river_zones = q.filter(MiningZone.river_name == req.river_name).all()
        zones = river_zones if river_zones else q.all()
    else:
        zones = q.all()
    res = verify_location_against_zones(req.latitude, req.longitude, zones, radius_m=req.radius_m)
    return MiningZoneCheckResponse(**res)


@router.post("/api/analysis/compare")
async def compare_satellite_images(
    before_image: Optional[UploadFile] = File(default=None),
    after_image: Optional[UploadFile] = File(default=None),
    before_obs_id: Optional[int] = Form(default=None),
    after_obs_id: Optional[int] = Form(default=None),
    river_stretch_id: Optional[int] = Form(default=None),
    location_name: str = Form(default="Custom Surveillance Site"),
    river_name: str = Form(default="Son River"),
    district: str = Form(default="Bhojpur"),
    latitude: float = Form(default=25.579),
    longitude: float = Form(default=84.795),
    before_date: str = Form(default="2026-01-12"),
    after_date: str = Form(default="2026-03-18"),
    gsd_meters: float = Form(default=10.0),
    sensitivity: float = Form(default=0.55),
    channel_distance_m: float = Form(default=85.0),
    save_as_detection: bool = Form(default=True),
    db: Session = Depends(get_db),
):
    images_dir = settings.storage_path / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    is_demo_run = False
    if before_image is not None and after_image is not None:
        before_bytes = await before_image.read()
        after_bytes = await after_image.read()
        if len(before_bytes) > settings.max_upload_bytes or len(after_bytes) > settings.max_upload_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Uploaded image exceeds max limit of {settings.MAX_UPLOAD_MB} MB.",
            )
    elif before_obs_id is not None and after_obs_id is not None:
        obs1 = db.query(SatelliteObservation).filter(SatelliteObservation.id == before_obs_id).first()
        obs2 = db.query(SatelliteObservation).filter(SatelliteObservation.id == after_obs_id).first()
        if not obs1 or not obs2:
            raise HTTPException(status_code=404, detail="Selected satellite observation ID not found.")
        p1 = images_dir / obs1.image_filename
        p2 = images_dir / obs2.image_filename
        if not p1.exists() or not p2.exists():
            raise HTTPException(status_code=404, detail="Observation image file missing on storage.")
        before_bytes = p1.read_bytes()
        after_bytes = p2.read_bytes()
        before_date = obs1.acquisition_date
        after_date = obs2.acquisition_date
        gsd_meters = obs1.resolution_m
        is_demo_run = obs1.is_demo or obs2.is_demo
        if river_stretch_id is None:
            river_stretch_id = obs1.river_stretch_id
    else:
        raise HTTPException(
            status_code=400,
            detail="Provide either both uploaded images (before_image, after_image) or both observation IDs (before_obs_id, after_obs_id).",
        )

    if river_stretch_id is not None:
        rs = db.query(RiverStretch).filter(RiverStretch.id == river_stretch_id).first()
        if rs:
            river_name = rs.river_name
            district = rs.district
            if location_name == "Custom Surveillance Site":
                location_name = f"{rs.river_name} — {rs.district} Analysis"

    try:
        cv_res = detector.analyze(
            before_bytes=before_bytes,
            after_bytes=after_bytes,
            output_dir=images_dir,
            gsd_meters=max(0.5, min(100.0, gsd_meters)),
            sensitivity=sensitivity,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    zones = db.query(MiningZone).all()
    perm_res = verify_location_against_zones(latitude, longitude, zones, radius_m=220.0)
    hist_count = db.query(DetectionRecord).filter(DetectionRecord.river_name == river_name).count()
    risk_res = compute_explainable_risk(
        change_area_m2=cv_res.estimated_area_m2,
        repeated_observations=max(1, min(4, hist_count + 1)),
        distance_from_channel_m=channel_distance_m,
        permission_status=perm_res["status"],
        historical_suspicious_count=hist_count,
        statistical_confidence=cv_res.statistical_confidence,
        cloud_glint_pct=cv_res.validation.cloud_glint_pct,
    )

    saved_detection: Optional[DetectionOut] = None
    if save_as_detection:
        det_code = f"DET-2026-{uuid.uuid4().hex[:5].upper()}"
        det = DetectionRecord(
            detection_code=det_code,
            river_stretch_id=river_stretch_id,
            location_name=location_name,
            river_name=river_name,
            district=district,
            latitude=latitude,
            longitude=longitude,
            before_date=before_date,
            after_date=after_date,
            change_area_m2=cv_res.estimated_area_m2,
            exposed_sand_delta_pct=cv_res.exposed_sand_delta_pct,
            confidence_score=cv_res.statistical_confidence,
            risk_score=risk_res.risk_score,
            risk_category=risk_res.risk_category,
            permission_status=perm_res["status"],
            matched_zone_code=perm_res["matched_zone_code"],
            inspection_status="Newly detected",
            methodology=cv_res.methodology,
            factor_breakdown_json=json.dumps([f.model_dump() for f in risk_res.factors]),
            uncertainty_notes=" ".join(cv_res.limitations + risk_res.uncertainty_indicators),
            regions_json=json.dumps(cv_res.regions),
            before_image_file=cv_res.before_filename,
            after_image_file=cv_res.after_filename,
            overlay_image_file=cv_res.overlay_filename,
            heatmap_image_file=cv_res.heatmap_filename,
            summary=cv_res.summary,
            is_demo=is_demo_run,
        )
        db.add(det)
        db.flush()
        db.add(
            InspectionLog(
                detection_id=det.id,
                previous_status=None,
                new_status="Newly detected",
                reviewer_role="Satellite Analysis Pipeline",
                notes="Created from interactive multi-temporal change analysis.",
            )
        )
        db.commit()
        db.refresh(det)
        saved_detection = _detection_to_out(det)

    return {
        "methodology": cv_res.methodology,
        "is_baseline_model": cv_res.is_baseline_model,
        "validation": {
            "valid": cv_res.validation.valid,
            "before_dimensions": list(cv_res.validation.before_dimensions),
            "after_dimensions": list(cv_res.validation.after_dimensions),
            "dimensions_matched": cv_res.validation.dimensions_matched,
            "alignment_shift_px": list(cv_res.validation.alignment_shift_px),
            "alignment_applied": cv_res.validation.alignment_applied,
            "alignment_quality": cv_res.validation.alignment_quality,
            "cloud_glint_pct": cv_res.validation.cloud_glint_pct,
            "illumination_normalized": cv_res.validation.illumination_normalized,
            "warnings": cv_res.validation.warnings,
        },
        "metrics": {
            "changed_pixels": cv_res.changed_pixels,
            "total_pixels": cv_res.total_pixels,
            "change_ratio_pct": cv_res.change_ratio_pct,
            "estimated_area_m2": cv_res.estimated_area_m2,
            "exposed_sand_delta_pct": cv_res.exposed_sand_delta_pct,
            "statistical_confidence": cv_res.statistical_confidence,
        },
        "regions": cv_res.regions,
        "images": {
            "before_url": f"/api/media/images/{cv_res.before_filename}",
            "after_url": f"/api/media/images/{cv_res.after_filename}",
            "overlay_url": f"/api/media/images/{cv_res.overlay_filename}",
            "heatmap_url": f"/api/media/images/{cv_res.heatmap_filename}",
        },
        "permission_verification": perm_res,
        "risk_assessment": risk_res.model_dump(),
        "summary": cv_res.summary,
        "limitations": cv_res.limitations,
        "saved_detection": saved_detection.model_dump() if saved_detection else None,
        "disclaimer": settings.DISCLAIMER_TEXT,
    }


@router.get("/api/detections", response_model=List[DetectionOut])
def list_detections(
    river: Optional[str] = Query(default=None),
    risk_category: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(DetectionRecord)
    if river:
        q = q.filter(DetectionRecord.river_name == river)
    if risk_category:
        q = q.filter(DetectionRecord.risk_category == risk_category.lower())
    if status:
        q = q.filter(DetectionRecord.inspection_status == status)
    if date_from:
        q = q.filter(DetectionRecord.after_date >= date_from)
    if date_to:
        q = q.filter(DetectionRecord.after_date <= date_to)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(
            (DetectionRecord.location_name.ilike(term))
            | (DetectionRecord.river_name.ilike(term))
            | (DetectionRecord.detection_code.ilike(term))
            | (DetectionRecord.district.ilike(term))
        )

    rows = q.order_by(DetectionRecord.risk_score.desc(), DetectionRecord.created_at.desc()).all()
    return [_detection_to_out(r) for r in rows]


@router.get("/api/detections/{detection_id}", response_model=DetectionOut)
def get_detection(detection_id: int, db: Session = Depends(get_db)):
    det = db.query(DetectionRecord).filter(DetectionRecord.id == detection_id).first()
    if not det:
        raise HTTPException(status_code=404, detail="Detection record not found.")
    return _detection_to_out(det)


@router.patch("/api/detections/{detection_id}/status", response_model=DetectionOut)
def update_detection_status(
    detection_id: int,
    payload: StatusUpdateRequest,
    db: Session = Depends(get_db),
):
    if payload.inspection_status not in VALID_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status. Allowed values: {sorted(VALID_STATUSES)}",
        )
    det = db.query(DetectionRecord).filter(DetectionRecord.id == detection_id).first()
    if not det:
        raise HTTPException(status_code=404, detail="Detection record not found.")

    prev = det.inspection_status
    det.inspection_status = payload.inspection_status
    db.add(
        InspectionLog(
            detection_id=det.id,
            previous_status=prev,
            new_status=payload.inspection_status,
            reviewer_role=payload.reviewer_role,
            notes=payload.notes or f"Status transitioned from '{prev}' to '{payload.inspection_status}'.",
        )
    )
    db.commit()
    db.refresh(det)
    return _detection_to_out(det)


@router.post("/api/detections/{detection_id}/recalculate-risk", response_model=RiskAssessmentOut)
def recalculate_detection_risk(
    detection_id: int,
    weights: RiskWeights,
    db: Session = Depends(get_db),
):
    det = db.query(DetectionRecord).filter(DetectionRecord.id == detection_id).first()
    if not det:
        raise HTTPException(status_code=404, detail="Detection record not found.")

    hist_count = db.query(DetectionRecord).filter(DetectionRecord.river_name == det.river_name).count()
    assessment = compute_explainable_risk(
        change_area_m2=det.change_area_m2,
        repeated_observations=min(4, max(1, hist_count)),
        distance_from_channel_m=75.0,
        permission_status=det.permission_status,
        historical_suspicious_count=hist_count,
        statistical_confidence=det.confidence_score,
        cloud_glint_pct=2.5,
        weights=weights,
    )
    return assessment


@router.get("/api/evidence/{detection_id}/pdf")
def download_evidence_pdf(detection_id: int, db: Session = Depends(get_db)):
    det = db.query(DetectionRecord).filter(DetectionRecord.id == detection_id).first()
    if not det:
        raise HTTPException(status_code=404, detail="Detection record not found.")
    pdf_bytes = generate_evidence_pdf(det, settings.storage_path)
    filename = f"SandShield_Evidence_{det.detection_code}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/api/environmental", response_model=List[EnvironmentalMetricOut])
def list_environmental_metrics(
    river_stretch_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(EnvironmentalMetric)
    if river_stretch_id is not None:
        q = q.filter(EnvironmentalMetric.river_stretch_id == river_stretch_id)
    rows = q.order_by(EnvironmentalMetric.river_stretch_id.asc(), EnvironmentalMetric.observation_date.asc()).all()
    stretches = {s.id: s for s in db.query(RiverStretch).all()}
    out: List[EnvironmentalMetricOut] = []
    for m in rows:
        rs = stretches.get(m.river_stretch_id)
        out.append(
            EnvironmentalMetricOut(
                id=m.id,
                river_stretch_id=m.river_stretch_id,
                river_name=rs.river_name if rs else "Unknown River",
                stretch_name=rs.name if rs else "Unknown Stretch",
                observation_date=m.observation_date,
                exposed_sand_ha=m.exposed_sand_ha,
                channel_shift_m=m.channel_shift_m,
                bank_erosion_index=m.bank_erosion_index,
                turbidity_proxy=m.turbidity_proxy,
                vegetation_loss_ha=m.vegetation_loss_ha,
                indicator_note=m.indicator_note,
                is_demo=m.is_demo,
            )
        )
    return out


@router.post("/api/demo/reset")
def reset_demo_environment(db: Session = Depends(get_db)):
    seed_demo_data(db, settings.storage_path, force=True)
    return {"status": "ok", "message": "Demonstration dataset reset cleanly."}
