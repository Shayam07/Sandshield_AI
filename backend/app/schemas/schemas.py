from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RiverStretchOut(BaseModel):
    id: int
    code: str
    name: str
    river_name: str
    district: str
    state: str
    length_km: float
    monitored_area_sq_km: float
    center_lat: float
    center_lng: float
    geometry_geojson: Dict[str, Any]
    boundary_geojson: Optional[Dict[str, Any]] = None
    description: str
    is_demo: bool
    detection_count: int = 0
    high_priority_count: int = 0


class SatelliteObservationOut(BaseModel):
    id: int
    obs_code: str
    river_stretch_id: int
    sensor: str
    acquisition_date: str
    cloud_cover_pct: float
    resolution_m: float
    image_url: str
    width_px: int
    height_px: int
    bbox_geojson: Optional[Dict[str, Any]] = None
    data_source: str
    is_demo: bool


class SentinelStatusOut(BaseModel):
    configured: bool
    provider: str
    missing_env: List[str]
    setup_url: str
    token_url: str
    max_cloud_pct: float
    public_fallback: bool = True
    live_source: str = "aws-public-cog"
    demo_mode: bool


class SentinelAcquireRequest(BaseModel):
    river_stretch_id: int
    before_from: str = Field(..., min_length=10, max_length=10)
    before_to: str = Field(..., min_length=10, max_length=10)
    after_from: str = Field(..., min_length=10, max_length=10)
    after_to: str = Field(..., min_length=10, max_length=10)
    size_km: float = Field(default=6.0, ge=1.0, le=40.0)
    max_cloud_pct: float = Field(default=40.0, ge=0.0, le=100.0)


class SentinelSceneInfo(BaseModel):
    scene_id: Optional[str] = None
    acquisition_date: str
    cloud_cover_pct: float
    bbox: List[float]
    window: List[str]
    scene_found_by_catalog: bool


class SentinelAcquireResponse(BaseModel):
    provider: str
    live_source: str = "aws-public-cog"
    observations: List["SatelliteObservationOut"]
    scenes: List[SentinelSceneInfo]
    limitations: List[str]


class MiningZoneOut(BaseModel):
    id: int
    zone_code: str
    name: str
    river_name: str
    district: str
    permit_status: str
    valid_from: Optional[str] = None
    valid_until: Optional[str] = None
    max_depth_m: Optional[float] = None
    area_ha: float
    geometry_geojson: Dict[str, Any]
    source_note: str
    is_demo: bool


class MiningZoneCheckRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    radius_m: float = Field(default=250.0, ge=10, le=10000)
    river_name: Optional[str] = None


class MiningZoneCheckResponse(BaseModel):
    status: str
    matched_zone_code: Optional[str] = None
    matched_zone_name: Optional[str] = None
    permit_status: Optional[str] = None
    distance_to_nearest_zone_m: Optional[float] = None
    overlap_assessment: str
    disclaimer: str


class RiskFactorItem(BaseModel):
    key: str
    label: str
    score: float
    max_score: float
    weight_pct: float
    explanation: str


class RiskWeights(BaseModel):
    change_magnitude: float = Field(default=25.0, ge=0, le=100)
    repeated_activity: float = Field(default=15.0, ge=0, le=100)
    channel_proximity: float = Field(default=20.0, ge=0, le=100)
    permission_status: float = Field(default=20.0, ge=0, le=100)
    historical_activity: float = Field(default=10.0, ge=0, le=100)
    evidence_reliability: float = Field(default=10.0, ge=0, le=100)


class RiskAssessmentOut(BaseModel):
    risk_score: float
    risk_category: str
    factors: List[RiskFactorItem]
    data_quality_score: float
    uncertainty_indicators: List[str]
    scoring_method: str
    human_verification_warning: str


class InspectionLogOut(BaseModel):
    id: int
    previous_status: Optional[str] = None
    new_status: str
    reviewer_role: str
    notes: str
    created_at: datetime


class DetectionOut(BaseModel):
    id: int
    detection_code: str
    river_stretch_id: Optional[int] = None
    location_name: str
    river_name: str
    district: str
    latitude: float
    longitude: float
    before_date: str
    after_date: str
    change_area_m2: float
    exposed_sand_delta_pct: float
    confidence_score: float
    risk_score: float
    risk_category: str
    permission_status: str
    matched_zone_code: Optional[str] = None
    inspection_status: str
    methodology: str
    factor_breakdown: List[RiskFactorItem]
    uncertainty_notes: str
    regions: List[Dict[str, Any]]
    before_image_url: str
    after_image_url: str
    overlay_image_url: str
    heatmap_image_url: str
    summary: str
    is_demo: bool
    created_at: datetime
    updated_at: datetime
    inspection_logs: List[InspectionLogOut] = []


class StatusUpdateRequest(BaseModel):
    inspection_status: str
    reviewer_role: str = Field(default="Authorized Environmental Reviewer", min_length=2, max_length=120)
    notes: str = Field(default="", max_length=1000)


class EnvironmentalMetricOut(BaseModel):
    id: int
    river_stretch_id: int
    river_name: str
    stretch_name: str
    observation_date: str
    exposed_sand_ha: float
    channel_shift_m: float
    bank_erosion_index: float
    turbidity_proxy: float
    vegetation_loss_ha: float
    indicator_note: str
    is_demo: bool


class OverviewResponse(BaseModel):
    demo_mode: bool
    disclaimer: str
    monitored_stretches_count: int
    suspicious_detections_count: int
    high_priority_count: int
    pending_verifications_count: int
    total_monitored_area_sq_km: float
    total_detected_change_ha: float
    risk_distribution: List[Dict[str, Any]]
    status_distribution: List[Dict[str, Any]]
    recent_detections: List[DetectionOut]
    recent_logs: List[Dict[str, Any]]
    available_rivers: List[str]
    available_districts: List[str]
