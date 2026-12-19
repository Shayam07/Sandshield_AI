import json
import math
from typing import Any, Dict, List, Optional, Tuple

from shapely.geometry import Point, Polygon, MultiPolygon, shape
from shapely.ops import nearest_points

from app.core.config import settings
from app.db.models import MiningZone


PERMISSION_WITHIN = "Within an available approved boundary"
PERMISSION_OUTSIDE = "Outside available approved boundaries"
PERMISSION_UNAVAILABLE = "Boundary information unavailable"
PERMISSION_MANUAL = "Requires manual verification"


def approx_meters_distance(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Haversine distance in meters between two WGS84 points."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_polygon_area_ha(geom) -> float:
    """Approximate area in hectares for WGS84 polygon using local latitude cosine scaling."""
    if geom.is_empty:
        return 0.0
    centroid = geom.centroid
    lat_rad = math.radians(centroid.y)
    m_per_deg_lat = 111132.92
    m_per_deg_lon = 111412.84 * math.cos(lat_rad)
    # Scale geometry coordinates into local meters
    coords_scaled = []
    if isinstance(geom, Polygon):
        polys = [geom]
    elif isinstance(geom, MultiPolygon):
        polys = list(geom.geoms)
    else:
        return 0.0
    total_m2 = 0.0
    for poly in polys:
        exterior = [(x * m_per_deg_lon, y * m_per_deg_lat) for x, y in poly.exterior.coords]
        area = Polygon(exterior).area
        for ring in poly.interiors:
            hole = [(x * m_per_deg_lon, y * m_per_deg_lat) for x, y in ring.coords]
            area -= Polygon(hole).area
        total_m2 += max(0.0, area)
    return round(total_m2 / 10000.0, 2)


def validate_and_extract_geojson_zones(raw_geojson: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Validate uploaded GeoJSON (FeatureCollection, Feature, or Polygon/MultiPolygon)
    and return normalized polygon records ready for persistence.
    """
    if not isinstance(raw_geojson, dict) or "type" not in raw_geojson:
        raise ValueError("Invalid GeoJSON object: missing 'type' field.")

    gtype = raw_geojson.get("type")
    features: List[Dict[str, Any]] = []
    if gtype == "FeatureCollection":
        raw_features = raw_geojson.get("features")
        if not isinstance(raw_features, list) or not raw_features:
            raise ValueError("GeoJSON FeatureCollection contains no features.")
        features = raw_features
    elif gtype == "Feature":
        features = [raw_geojson]
    elif gtype in {"Polygon", "MultiPolygon"}:
        features = [{"type": "Feature", "properties": {}, "geometry": raw_geojson}]
    else:
        raise ValueError(f"Unsupported GeoJSON root type '{gtype}'. Provide Polygon, MultiPolygon, Feature, or FeatureCollection.")

    parsed: List[Dict[str, Any]] = []
    for idx, feat in enumerate(features, start=1):
        if not isinstance(feat, dict) or "geometry" not in feat:
            raise ValueError(f"Feature #{idx} is missing a 'geometry' object.")
        geom_dict = feat["geometry"]
        if not isinstance(geom_dict, dict) or geom_dict.get("type") not in {"Polygon", "MultiPolygon"}:
            raise ValueError(f"Feature #{idx} geometry must be Polygon or MultiPolygon.")
        geom = shape(geom_dict)
        if not geom.is_valid or geom.is_empty:
            raise ValueError(f"Feature #{idx} geometry is invalid or empty.")

        props = feat.get("properties") or {}
        area_ha = compute_polygon_area_ha(geom)
        parsed.append(
            {
                "name": str(props.get("name") or f"Uploaded Mining Zone #{idx}")[:160],
                "river_name": str(props.get("river_name") or props.get("river") or "Unspecified River")[:120],
                "district": str(props.get("district") or "Unspecified District")[:120],
                "permit_status": str(props.get("permit_status") or "uploaded_demo")[:64],
                "valid_from": props.get("valid_from"),
                "valid_until": props.get("valid_until"),
                "max_depth_m": float(props["max_depth_m"]) if props.get("max_depth_m") is not None else None,
                "area_ha": float(props.get("area_ha") or area_ha),
                "geometry_geojson": geom_dict,
                "source_note": str(
                    props.get("source_note")
                    or "User-uploaded GeoJSON boundary (requires official authority verification)"
                ),
            }
        )
    return parsed


def verify_location_against_zones(
    latitude: float,
    longitude: float,
    zones: List[MiningZone],
    radius_m: float = 250.0,
) -> Dict[str, Any]:
    """
    Evaluate a coordinate + approximate change footprint radius against available MiningZone records.
    Never claims that falling outside an uploaded polygon proves illegality.
    """
    if not zones:
        return {
            "status": PERMISSION_UNAVAILABLE,
            "matched_zone_code": None,
            "matched_zone_name": None,
            "permit_status": None,
            "distance_to_nearest_zone_m": None,
            "overlap_assessment": "No mining permission boundary polygons are loaded for comparison.",
            "disclaimer": settings.DISCLAIMER_TEXT,
        }

    pt = Point(longitude, latitude)
    # Approximate degree buffer for spatial overlap test
    deg_buffer = radius_m / 111132.0
    footprint = pt.buffer(deg_buffer)

    nearest_zone: Optional[MiningZone] = None
    nearest_dist_m: Optional[float] = None
    inside: List[MiningZone] = []
    overlapping: List[Tuple[MiningZone, float]] = []

    for zone in zones:
        geom = shape(json.loads(zone.geometry_geojson))
        if geom.is_empty:
            continue
        if geom.covers(pt):
            inside.append(zone)
        elif geom.intersects(footprint):
            p1, p2 = nearest_points(pt, geom)
            dist_m = round(approx_meters_distance(p1.y, p1.x, p2.y, p2.x), 1)
            overlapping.append((zone, dist_m))

        p1, p2 = nearest_points(pt, geom)
        dist_m = approx_meters_distance(p1.y, p1.x, p2.y, p2.x)
        if nearest_dist_m is None or dist_m < nearest_dist_m:
            nearest_dist_m = dist_m
            nearest_zone = zone

    # Check every containing zone, not just the first one.
    restricted_inside = [
        z for z in inside if "expired" in z.permit_status or "suspended" in z.permit_status
    ]
    if restricted_inside:
        zone = restricted_inside[0]
        return {
            "status": PERMISSION_MANUAL,
            "matched_zone_code": zone.zone_code,
            "matched_zone_name": zone.name,
            "permit_status": zone.permit_status,
            "distance_to_nearest_zone_m": 0.0,
            "overlap_assessment": (
                f"Point falls inside boundary '{zone.name}' ({zone.zone_code}), whose status is "
                f"'{zone.permit_status}'. Authorized permit-status verification is required."
            ),
            "disclaimer": settings.DISCLAIMER_TEXT,
        }
    if inside:
        zone = inside[0]
        return {
            "status": PERMISSION_WITHIN,
            "matched_zone_code": zone.zone_code,
            "matched_zone_name": zone.name,
            "permit_status": zone.permit_status,
            "distance_to_nearest_zone_m": 0.0,
            "overlap_assessment": (
                f"Point falls within available boundary '{zone.name}' ({zone.zone_code}). "
                "Authorized review is still required to verify depth, volume, and active permit compliance."
            ),
            "disclaimer": settings.DISCLAIMER_TEXT,
        }
    if overlapping:
        zone, dist_m = min(overlapping, key=lambda item: item[1])
        return {
            "status": PERMISSION_MANUAL,
            "matched_zone_code": zone.zone_code,
            "matched_zone_name": zone.name,
            "permit_status": zone.permit_status,
            "distance_to_nearest_zone_m": dist_m,
            "overlap_assessment": (
                f"Change footprint overlaps buffer (~{dist_m} m) near boundary '{zone.name}' ({zone.zone_code}). "
                "Georeferencing uncertainty or boundary spill requires manual verification."
            ),
            "disclaimer": settings.DISCLAIMER_TEXT,
        }

    rounded_dist = round(nearest_dist_m, 1) if nearest_dist_m is not None else None
    return {
        "status": PERMISSION_OUTSIDE,
        "matched_zone_code": nearest_zone.zone_code if nearest_zone else None,
        "matched_zone_name": nearest_zone.name if nearest_zone else None,
        "permit_status": nearest_zone.permit_status if nearest_zone else None,
        "distance_to_nearest_zone_m": rounded_dist,
        "overlap_assessment": (
            f"Location lies ~{rounded_dist} m outside available boundaries (nearest: "
            f"{nearest_zone.name if nearest_zone else 'N/A'}). Falling outside loaded polygons does NOT "
            "conclusively establish unauthorized activity, as permit datasets may be incomplete."
        ),
        "disclaimer": settings.DISCLAIMER_TEXT,
    }
