import re
from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, model_validator, field_validator

from app.core.config import settings
from app.core.phone import normalize_phone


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


# --- Settings ---------------------------------------------------------------

EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
PHONE_PATTERN = r"^\+[1-9]\d{7,14}$"


class ProfileSettings(BaseModel):
    display_name: str = Field(min_length=2, max_length=120)
    role: str = Field(min_length=2, max_length=120)
    district: str = Field(min_length=2, max_length=120)
    contact_email: str = Field(default="", max_length=255)

    @field_validator("contact_email")
    @classmethod
    def validate_contact_email(cls, value: str) -> str:
        value = value.strip()
        if value and not re.fullmatch(EMAIL_PATTERN, value):
            raise ValueError("Enter a valid contact email or leave it blank.")
        return value

    @field_validator("district")
    @classmethod
    def validate_district(cls, value: str) -> str:
        if value.strip() not in settings.clean_demo_districts:
            raise ValueError("Select a Tamil Nadu district.")
        return value.strip()


class NotificationPreferences(BaseModel):
    sms_enabled: bool
    email_enabled: bool
    severity_threshold: Literal["low", "medium", "high", "critical"]
    include_evidence_link: bool = True

    @model_validator(mode="after")
    def at_least_one_channel(self) -> "NotificationPreferences":
        if not self.sms_enabled and not self.email_enabled:
            raise ValueError("Enable at least one notification channel.")
        return self


class AlertThresholds(BaseModel):
    medium_min: float = Field(ge=0, le=100)
    high_min: float = Field(ge=0, le=100)
    critical_min: float = Field(ge=0, le=100)

    @model_validator(mode="after")
    def ordered_thresholds(self) -> "AlertThresholds":
        if not (self.medium_min < self.high_min < self.critical_min):
            raise ValueError("Thresholds must increase: medium < high < critical.")
        return self


class RegionSettings(BaseModel):
    state: Literal["Tamil Nadu"] = "Tamil Nadu"
    default_district: str
    monitored_districts: List[str] = Field(min_length=1)
    map_center_lat: float = Field(ge=8.0, le=13.5)
    map_center_lng: float = Field(ge=75.5, le=80.5)
    map_zoom: int = Field(ge=5, le=12)

    @model_validator(mode="after")
    def validate_districts(self) -> "RegionSettings":
        allowed = set(settings.clean_demo_districts)
        if self.default_district not in allowed:
            raise ValueError("Default district must be in Tamil Nadu.")
        if any(d not in allowed for d in self.monitored_districts):
            raise ValueError("All monitored districts must be in Tamil Nadu.")
        if self.default_district not in self.monitored_districts:
            raise ValueError("Default district must also be a monitored district.")
        return self


class AppSettingsUpdate(BaseModel):
    profile: ProfileSettings
    notification_preferences: NotificationPreferences
    alert_thresholds: AlertThresholds
    region: RegionSettings


class AppSettingsOut(AppSettingsUpdate):
    demo_mode: bool
    app_env: str
    integration_status: Dict[str, Any]
    requires_admin_token: bool
    updated_at: Optional[datetime] = None


# --- Alert notifications ----------------------------------------------------

class RecipientCreate(BaseModel):
    display_name: str = Field(min_length=2, max_length=160)
    role: str = Field(min_length=2, max_length=120)
    channel: Literal["sms", "email", "whatsapp"]
    phone_number: Optional[str] = None
    email: Optional[str] = None
    district: Optional[str] = None

    @field_validator("phone_number", mode="before")
    @classmethod
    def clean_phone_number(cls, value: Any) -> Any:
        if value is None or not isinstance(value, str):
            return value
        return normalize_phone(value) or None

    @field_validator("email", mode="before")
    @classmethod
    def clean_recipient_email(cls, value: Any) -> Any:
        if value is None or not isinstance(value, str):
            return value
        return value.strip().lower() or None

    @model_validator(mode="after")
    def validate_channel_details(self) -> "RecipientCreate":
        if self.channel in ("sms", "whatsapp"):
            if not self.phone_number or not re.fullmatch(PHONE_PATTERN, self.phone_number.strip()):
                raise ValueError(
                    "Phone number is not valid. Enter 10 digits like 9876543210, or the full number with country code like +919876543210."
                )
        else:
            if not self.email or not re.fullmatch(EMAIL_PATTERN, self.email.strip()):
                raise ValueError("Email recipients need a valid email address like name@gmail.com.")
        if self.district is not None and self.district.strip() not in settings.clean_demo_districts:
            raise ValueError("Recipient district must be in Tamil Nadu or left blank.")
        return self


# --- User accounts --------------------------------------------------------

class UserRegister(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: str = Field(max_length=255)
    password: str = Field(min_length=6, max_length=128)
    role: Optional[str] = Field(default=None, max_length=120)

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not re.fullmatch(EMAIL_PATTERN, value):
            raise ValueError("Enter a valid email address.")
        return value


class UserLogin(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    created_at: datetime


class AuthResponse(BaseModel):
    token: str
    user: UserOut


class RecipientUpdate(BaseModel):
    is_active: Optional[bool] = None
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=160)


class RecipientOut(BaseModel):
    id: int
    recipient_code: str
    display_name: str
    role: str
    channel: str
    phone_number: Optional[str] = None
    email: Optional[str] = None
    district: Optional[str] = None
    is_active: bool
    is_demo: bool
    created_at: datetime
    updated_at: datetime


class DeliveryOut(BaseModel):
    id: int
    channel: str
    recipient_label: str
    delivery_status: str
    provider_detail: str
    provider_reference: Optional[str] = None
    sent_at: Optional[datetime] = None
    created_at: datetime


class AlertCreateRequest(BaseModel):
    detection_id: int
    severity: Optional[Literal["low", "medium", "high", "critical"]] = None
    note: str = Field(default="", max_length=500)


class ApprovalRequest(BaseModel):
    approved_by: str = Field(min_length=3, max_length=120)
    note: str = Field(default="", max_length=500)


class AlertOut(BaseModel):
    id: int
    alert_code: str
    detection_id: Optional[int] = None
    district: str
    latitude: float
    longitude: float
    severity: str
    risk_score: float
    detection_date: str
    evidence_url: str
    summary: str
    approval_status: str
    approved_by: Optional[str] = None
    approved_at: Optional[datetime] = None
    created_by: str
    is_demo: bool
    created_at: datetime
    updated_at: datetime
    deliveries: List[DeliveryOut] = []
