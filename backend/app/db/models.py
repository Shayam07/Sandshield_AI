from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.db.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class RiverStretch(Base):
    __tablename__ = "river_stretches"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(40), unique=True, nullable=False, index=True)
    name = Column(String(160), nullable=False)
    river_name = Column(String(120), nullable=False, index=True)
    district = Column(String(120), nullable=False, index=True)
    state = Column(String(120), nullable=False)
    length_km = Column(Float, nullable=False)
    monitored_area_sq_km = Column(Float, nullable=False)
    center_lat = Column(Float, nullable=False)
    center_lng = Column(Float, nullable=False)
    geometry_geojson = Column(Text, nullable=False)
    boundary_geojson = Column(Text, nullable=True)
    description = Column(Text, nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    observations = relationship("SatelliteObservation", back_populates="river_stretch", cascade="all, delete-orphan")
    detections = relationship("DetectionRecord", back_populates="river_stretch", cascade="all, delete-orphan")
    environmental_metrics = relationship("EnvironmentalMetric", back_populates="river_stretch", cascade="all, delete-orphan")


class SatelliteObservation(Base):
    __tablename__ = "satellite_observations"

    id = Column(Integer, primary_key=True, index=True)
    obs_code = Column(String(48), unique=True, nullable=False, index=True)
    river_stretch_id = Column(Integer, ForeignKey("river_stretches.id"), nullable=False, index=True)
    sensor = Column(String(80), nullable=False)
    acquisition_date = Column(String(20), nullable=False, index=True)
    cloud_cover_pct = Column(Float, default=0.0, nullable=False)
    resolution_m = Column(Float, default=10.0, nullable=False)
    image_filename = Column(String(255), nullable=False)
    width_px = Column(Integer, nullable=False)
    height_px = Column(Integer, nullable=False)
    bbox_geojson = Column(Text, nullable=True)
    data_source = Column(String(200), nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    river_stretch = relationship("RiverStretch", back_populates="observations")


class MiningZone(Base):
    __tablename__ = "mining_zones"

    id = Column(Integer, primary_key=True, index=True)
    zone_code = Column(String(48), unique=True, nullable=False, index=True)
    name = Column(String(160), nullable=False)
    river_name = Column(String(120), nullable=False, index=True)
    district = Column(String(120), nullable=False)
    permit_status = Column(String(64), nullable=False)  # approved_demo, expired_demo, suspended_demo
    valid_from = Column(String(20), nullable=True)
    valid_until = Column(String(20), nullable=True)
    max_depth_m = Column(Float, nullable=True)
    area_ha = Column(Float, nullable=False)
    geometry_geojson = Column(Text, nullable=False)
    source_note = Column(Text, nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class DetectionRecord(Base):
    __tablename__ = "detection_records"

    id = Column(Integer, primary_key=True, index=True)
    detection_code = Column(String(48), unique=True, nullable=False, index=True)
    river_stretch_id = Column(Integer, ForeignKey("river_stretches.id"), nullable=True, index=True)
    location_name = Column(String(180), nullable=False)
    river_name = Column(String(120), nullable=False, index=True)
    district = Column(String(120), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    before_date = Column(String(20), nullable=False, index=True)
    after_date = Column(String(20), nullable=False, index=True)
    change_area_m2 = Column(Float, nullable=False)
    exposed_sand_delta_pct = Column(Float, nullable=False)
    confidence_score = Column(Float, nullable=False)
    risk_score = Column(Float, nullable=False, index=True)
    risk_category = Column(String(24), nullable=False, index=True)  # low, medium, high, critical
    permission_status = Column(String(80), nullable=False)
    matched_zone_code = Column(String(48), nullable=True)
    inspection_status = Column(String(64), nullable=False, default="Newly detected", index=True)
    methodology = Column(String(200), nullable=False)
    factor_breakdown_json = Column(Text, nullable=False)
    uncertainty_notes = Column(Text, nullable=False)
    regions_json = Column(Text, nullable=False)
    before_image_file = Column(String(255), nullable=False)
    after_image_file = Column(String(255), nullable=False)
    overlay_image_file = Column(String(255), nullable=False)
    heatmap_image_file = Column(String(255), nullable=False)
    summary = Column(Text, nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    river_stretch = relationship("RiverStretch", back_populates="detections")
    inspection_logs = relationship("InspectionLog", back_populates="detection", cascade="all, delete-orphan")
    alerts = relationship("AlertNotification", back_populates="detection")


class EnvironmentalMetric(Base):
    __tablename__ = "environmental_metrics"

    id = Column(Integer, primary_key=True, index=True)
    river_stretch_id = Column(Integer, ForeignKey("river_stretches.id"), nullable=False, index=True)
    observation_date = Column(String(20), nullable=False, index=True)
    exposed_sand_ha = Column(Float, nullable=False)
    channel_shift_m = Column(Float, nullable=False)
    bank_erosion_index = Column(Float, nullable=False)
    turbidity_proxy = Column(Float, nullable=False)
    vegetation_loss_ha = Column(Float, nullable=False)
    indicator_note = Column(Text, nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)

    river_stretch = relationship("RiverStretch", back_populates="environmental_metrics")


class InspectionLog(Base):
    __tablename__ = "inspection_logs"

    id = Column(Integer, primary_key=True, index=True)
    detection_id = Column(Integer, ForeignKey("detection_records.id"), nullable=False, index=True)
    previous_status = Column(String(64), nullable=True)
    new_status = Column(String(64), nullable=False)
    reviewer_role = Column(String(120), nullable=False)
    notes = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    detection = relationship("DetectionRecord", back_populates="inspection_logs")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    name = Column(String(160), nullable=False)
    role = Column(String(120), nullable=False, default="Reviewer")
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class AlertRecipient(Base):
    __tablename__ = "alert_recipients"

    id = Column(Integer, primary_key=True, index=True)
    recipient_code = Column(String(48), unique=True, nullable=False, index=True)
    display_name = Column(String(160), nullable=False)
    role = Column(String(120), nullable=False)
    channel = Column(String(16), nullable=False, index=True)  # sms | email | whatsapp
    phone_number = Column(String(32), nullable=True)
    email = Column(String(255), nullable=True)
    district = Column(String(120), nullable=True, index=True)
    is_active = Column(Boolean, default=True, nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    deliveries = relationship("NotificationDelivery", back_populates="recipient")


class AlertNotification(Base):
    __tablename__ = "alert_notifications"

    id = Column(Integer, primary_key=True, index=True)
    alert_code = Column(String(48), unique=True, nullable=False, index=True)
    detection_id = Column(Integer, ForeignKey("detection_records.id"), nullable=True, index=True)
    district = Column(String(120), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    severity = Column(String(24), nullable=False, index=True)
    risk_score = Column(Float, nullable=False)
    detection_date = Column(String(20), nullable=False)
    evidence_url = Column(String(255), nullable=False)
    summary = Column(Text, nullable=False)
    approval_status = Column(String(32), nullable=False, default="pending_approval", index=True)
    approved_by = Column(String(120), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    created_by = Column(String(120), nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    detection = relationship("DetectionRecord", back_populates="alerts")
    deliveries = relationship(
        "NotificationDelivery",
        back_populates="alert",
        cascade="all, delete-orphan",
    )


class NotificationDelivery(Base):
    __tablename__ = "notification_deliveries"

    id = Column(Integer, primary_key=True, index=True)
    alert_id = Column(Integer, ForeignKey("alert_notifications.id"), nullable=False, index=True)
    recipient_id = Column(Integer, ForeignKey("alert_recipients.id"), nullable=True, index=True)
    channel = Column(String(16), nullable=False, index=True)
    recipient_label = Column(String(255), nullable=False)
    delivery_status = Column(String(40), nullable=False, index=True)
    provider_detail = Column(Text, nullable=False)
    provider_reference = Column(String(120), nullable=True)
    sent_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    alert = relationship("AlertNotification", back_populates="deliveries")
    recipient = relationship("AlertRecipient", back_populates="deliveries")


class AppSetting(Base):
    __tablename__ = "app_settings"

    id = Column(Integer, primary_key=True)
    profile_json = Column(Text, nullable=False)
    notification_preferences_json = Column(Text, nullable=False)
    alert_thresholds_json = Column(Text, nullable=False)
    region_json = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
