from typing import Dict, List, Optional

from app.core.config import settings
from app.schemas.schemas import RiskAssessmentOut, RiskFactorItem, RiskWeights
from app.services.permission_service import (
    PERMISSION_MANUAL,
    PERMISSION_OUTSIDE,
    PERMISSION_UNAVAILABLE,
    PERMISSION_WITHIN,
)


DEFAULT_THRESHOLDS = {"medium_min": 35.0, "high_min": 58.0, "critical_min": 78.0}


def classify_risk(score: float, thresholds: Optional[Dict[str, float]] = None) -> str:
    t = thresholds or DEFAULT_THRESHOLDS
    if score >= float(t["critical_min"]):
        return "critical"
    if score >= float(t["high_min"]):
        return "high"
    if score >= float(t["medium_min"]):
        return "medium"
    return "low"

def compute_explainable_risk(
    change_area_m2: float,
    repeated_observations: int,
    distance_from_channel_m: float,
    permission_status: str,
    historical_suspicious_count: int,
    statistical_confidence: float,
    cloud_glint_pct: float = 0.0,
    weights: Optional[RiskWeights] = None,
    thresholds: Optional[Dict[str, float]] = None,
) -> RiskAssessmentOut:
    """
    Transparent, configurable multi-factor heuristic risk scorer (0-100).
    Explicitly NOT a trained ML probability prediction.
    """
    w = weights or RiskWeights()
    total_weight = (
        w.change_magnitude
        + w.repeated_activity
        + w.channel_proximity
        + w.permission_status
        + w.historical_activity
        + w.evidence_reliability
    )
    scale = 100.0 / total_weight if total_weight > 0 else 1.0

    # 1. Magnitude of detected change (saturates around 45,000 m2 / 4.5 ha)
    mag_norm = min(1.0, max(0.0, change_area_m2 / 45000.0))
    mag_max = round(w.change_magnitude * scale, 1)
    mag_score = round(mag_norm * mag_max, 1)

    # 2. Repeated changes across observations (1..4+ observations)
    rep_norm = min(1.0, max(0.0, (repeated_observations - 1) / 3.0))
    rep_max = round(w.repeated_activity * scale, 1)
    rep_score = round(rep_norm * rep_max, 1)

    # 3. Distance from active river channel (closer than 80m scores highest, > 600m lower)
    if distance_from_channel_m <= 80:
        prox_norm = 1.0
    elif distance_from_channel_m >= 650:
        prox_norm = 0.2
    else:
        prox_norm = 1.0 - 0.8 * ((distance_from_channel_m - 80.0) / 570.0)
    prox_max = round(w.channel_proximity * scale, 1)
    prox_score = round(prox_norm * prox_max, 1)

    # 4. Relationship with mining permission boundaries
    if permission_status == PERMISSION_OUTSIDE:
        perm_norm = 0.95
        perm_reason = "Location lies outside currently loaded approved polygons."
    elif permission_status == PERMISSION_MANUAL:
        perm_norm = 0.72
        perm_reason = "Overlaps buffer zone or expired/suspended demo permit; requires manual verification."
    elif permission_status == PERMISSION_UNAVAILABLE:
        perm_norm = 0.55
        perm_reason = "Permission boundary records are unavailable for this stretch."
    elif permission_status == PERMISSION_WITHIN:
        perm_norm = 0.20
        perm_reason = "Within an available approved boundary; elevated area still warrants compliance audit."
    else:
        perm_norm = 0.50
        perm_reason = f"Boundary classification: {permission_status}."
    perm_max = round(w.permission_status * scale, 1)
    perm_score = round(perm_norm * perm_max, 1)

    # 5. Historical suspicious activity in same stretch
    hist_norm = min(1.0, max(0.0, historical_suspicious_count / 4.0))
    hist_max = round(w.historical_activity * scale, 1)
    hist_score = round(hist_norm * hist_max, 1)

    # 6. Evidence reliability (statistical SNR separation penalized by cloud/glint)
    rel_norm = min(1.0, max(0.15, (statistical_confidence / 100.0) - (cloud_glint_pct / 100.0) * 0.5))
    rel_max = round(w.evidence_reliability * scale, 1)
    rel_score = round(rel_norm * rel_max, 1)

    factors: List[RiskFactorItem] = [
        RiskFactorItem(
            key="change_magnitude",
            label="Detected Change Magnitude",
            score=mag_score,
            max_score=mag_max,
            weight_pct=round(mag_max, 1),
            explanation=f"Estimated disturbed footprint of {change_area_m2:,.0f} m² ({change_area_m2/10000:.2f} ha).",
        ),
        RiskFactorItem(
            key="repeated_activity",
            label="Multi-Temporal Persistence",
            score=rep_score,
            max_score=rep_max,
            weight_pct=round(rep_max, 1),
            explanation=f"Observed across {repeated_observations} sequential observation window(s).",
        ),
        RiskFactorItem(
            key="channel_proximity",
            label="Active River Channel Proximity",
            score=prox_score,
            max_score=prox_max,
            weight_pct=round(prox_max, 1),
            explanation=f"Located ~{distance_from_channel_m:.0f} m from mapped river thalweg/channel centerline.",
        ),
        RiskFactorItem(
            key="permission_status",
            label="Permission Boundary Relationship",
            score=perm_score,
            max_score=perm_max,
            weight_pct=round(perm_max, 1),
            explanation=perm_reason,
        ),
        RiskFactorItem(
            key="historical_activity",
            label="Historical Stretch Activity",
            score=hist_score,
            max_score=hist_max,
            weight_pct=round(hist_max, 1),
            explanation=f"{historical_suspicious_count} prior flagged event(s) logged along this river stretch.",
        ),
        RiskFactorItem(
            key="evidence_reliability",
            label="Imagery & Signal Reliability",
            score=rel_score,
            max_score=rel_max,
            weight_pct=round(rel_max, 1),
            explanation=f"Statistical separation score {statistical_confidence:.1f}/100 with {cloud_glint_pct:.1f}% cloud/glint screening.",
        ),
    ]

    total_score = round(min(100.0, sum(f.score for f in factors)), 1)
    category = classify_risk(total_score, thresholds)

    data_quality = round(max(25.0, min(96.0, statistical_confidence - cloud_glint_pct * 1.2)), 1)
    uncertainty: List[str] = [
        "Heuristic weighted index (not a calibrated probability from ground-truth enforcement labels).",
        "Seasonal water-level drawdown and monsoon sediment transport can mimic dry-bar disturbance.",
    ]
    if permission_status in {PERMISSION_OUTSIDE, PERMISSION_UNAVAILABLE}:
        uncertainty.append("Permission boundary registry in demo mode may omit local short-term permits.")
    if cloud_glint_pct > 5.0:
        uncertainty.append(f"Elevated bright-pixel/glint fraction ({cloud_glint_pct:.1f}%) increases false-positive uncertainty.")

    return RiskAssessmentOut(
        risk_score=total_score,
        risk_category=category,
        factors=factors,
        data_quality_score=data_quality,
        uncertainty_indicators=uncertainty,
        scoring_method="Transparent Weighted Multi-Factor Heuristic Index (Configurable 0–100 Scale)",
        human_verification_warning=settings.DISCLAIMER_TEXT,
    )
