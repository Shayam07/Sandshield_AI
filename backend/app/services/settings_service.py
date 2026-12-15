import json
from typing import Any, Dict

from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import AppSetting

DEFAULT_PROFILE: Dict[str, Any] = {
    "display_name": "System Operator",
    "role": "Administrator",
    "district": settings.DEMO_DEFAULT_DISTRICT,
    "contact_email": "",
}

DEFAULT_NOTIFICATION_PREFERENCES: Dict[str, Any] = {
    "sms_enabled": True,
    "email_enabled": True,
    "severity_threshold": "high",
    "include_evidence_link": True,
}

DEFAULT_ALERT_THRESHOLDS: Dict[str, Any] = {
    "medium_min": 35.0,
    "high_min": 58.0,
    "critical_min": 78.0,
}

DEFAULT_REGION: Dict[str, Any] = {
    "state": settings.DEMO_STATE,
    "default_district": settings.DEMO_DEFAULT_DISTRICT,
    "monitored_districts": ["Erode", "Karur", "Madurai", "Tirunelveli"],
    "map_center_lat": settings.DEMO_MAP_CENTER_LAT,
    "map_center_lng": settings.DEMO_MAP_CENTER_LNG,
    "map_zoom": settings.DEMO_MAP_ZOOM,
}


def _clone(value: Dict[str, Any]) -> Dict[str, Any]:
    return json.loads(json.dumps(value))


def default_settings() -> Dict[str, Dict[str, Any]]:
    return {
        "profile": _clone(DEFAULT_PROFILE),
        "notification_preferences": _clone(DEFAULT_NOTIFICATION_PREFERENCES),
        "alert_thresholds": _clone(DEFAULT_ALERT_THRESHOLDS),
        "region": _clone(DEFAULT_REGION),
    }


def get_or_create_settings(db: Session) -> AppSetting:
    row = db.query(AppSetting).filter(AppSetting.id == 1).first()
    if row:
        return row

    defaults = default_settings()
    row = AppSetting(
        id=1,
        profile_json=json.dumps(defaults["profile"]),
        notification_preferences_json=json.dumps(defaults["notification_preferences"]),
        alert_thresholds_json=json.dumps(defaults["alert_thresholds"]),
        region_json=json.dumps(defaults["region"]),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def settings_to_dict(row: AppSetting) -> Dict[str, Dict[str, Any]]:
    return {
        "profile": json.loads(row.profile_json),
        "notification_preferences": json.loads(row.notification_preferences_json),
        "alert_thresholds": json.loads(row.alert_thresholds_json),
        "region": json.loads(row.region_json),
    }


def save_settings(db: Session, payload: Dict[str, Dict[str, Any]]) -> AppSetting:
    row = get_or_create_settings(db)
    row.profile_json = json.dumps(payload["profile"])
    row.notification_preferences_json = json.dumps(payload["notification_preferences"])
    row.alert_thresholds_json = json.dumps(payload["alert_thresholds"])
    row.region_json = json.dumps(payload["region"])
    db.commit()
    db.refresh(row)
    return row


def reset_settings(db: Session) -> AppSetting:
    return save_settings(db, default_settings())


def severity_from_score(score: float, thresholds: Dict[str, Any]) -> str:
    if score >= float(thresholds["critical_min"]):
        return "critical"
    if score >= float(thresholds["high_min"]):
        return "high"
    if score >= float(thresholds["medium_min"]):
        return "medium"
    return "low"


SEVERITY_ORDER = {"low": 0, "medium": 1, "high": 2, "critical": 3}
