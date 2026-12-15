import type {
  AlertNotification,
  DetectionRecord,
  MapFocusTarget,
  MiningZone,
  RiverStretch,
} from '../types';

export const TAMIL_NADU_MAP_CENTER: [number, number] = [11.4, 78.6];
export const TAMIL_NADU_MAP_ZOOM = 7;

export function isValidMapCoordinates(latitude: unknown, longitude: unknown): boolean {
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return false;
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function demoNote(isDemo: boolean): string | null {
  return isDemo ? 'Synthetic demo record — not a verified incident.' : null;
}

export function mapTargetFromDetection(detection: DetectionRecord): MapFocusTarget | null {
  if (!isValidMapCoordinates(detection.latitude, detection.longitude)) return null;
  return {
    key: `detection-${detection.id}`,
    source: 'detection',
    sourceId: detection.id,
    latitude: detection.latitude,
    longitude: detection.longitude,
    label: detection.detection_code,
    location: detection.location_name,
    district: detection.district,
    river: detection.river_name,
    landmark: detection.matched_zone_code
      ? `Permit reference ${detection.matched_zone_code}`
      : null,
    riskScore: detection.risk_score,
    severity: detection.risk_category,
    detectionDate: detection.after_date,
    alertStatus: detection.inspection_status,
    note: demoNote(detection.is_demo),
    zoom: 14,
  };
}

export function mapTargetFromAlert(
  alert: AlertNotification,
  detections: DetectionRecord[] = []
): MapFocusTarget | null {
  if (!isValidMapCoordinates(alert.latitude, alert.longitude)) return null;
  const linkedDetection =
    alert.detection_id !== null
      ? detections.find((detection) => detection.id === alert.detection_id)
      : undefined;
  return {
    key: `alert-${alert.id}`,
    source: 'alert',
    sourceId: alert.detection_id,
    latitude: alert.latitude,
    longitude: alert.longitude,
    label: alert.alert_code,
    location: linkedDetection?.location_name || `${alert.district} alert site`,
    district: alert.district,
    river: linkedDetection?.river_name || null,
    landmark: linkedDetection?.matched_zone_code
      ? `Permit reference ${linkedDetection.matched_zone_code}`
      : null,
    riskScore: alert.risk_score,
    severity: alert.severity,
    detectionDate: alert.detection_date,
    alertStatus: alert.approval_status.replace(/_/g, ' '),
    note: demoNote(alert.is_demo),
    zoom: 14,
  };
}

export function mapTargetFromRiverStretch(stretch: RiverStretch): MapFocusTarget | null {
  if (!isValidMapCoordinates(stretch.center_lat, stretch.center_lng)) return null;
  return {
    key: `river-stretch-${stretch.id}`,
    source: 'river_stretch',
    sourceId: stretch.id,
    latitude: stretch.center_lat,
    longitude: stretch.center_lng,
    label: stretch.code,
    location: stretch.name,
    district: stretch.district,
    river: stretch.river_name,
    landmark: `${stretch.length_km} km monitored reach`,
    detectionDate: null,
    alertStatus: null,
    note: demoNote(stretch.is_demo),
    zoom: 12,
  };
}

function firstZoneRing(zone: MiningZone): number[][] | null {
  const coordinates = zone.geometry_geojson?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length === 0) return null;
  const candidate =
    zone.geometry_geojson.type === 'Polygon' ? coordinates[0] : coordinates[0]?.[0];
  return Array.isArray(candidate) ? (candidate as number[][]) : null;
}

export function mapTargetFromMiningZone(zone: MiningZone): MapFocusTarget | null {
  const ring = firstZoneRing(zone);
  if (!ring) return null;
  const points = ring.filter(
    (point) => Array.isArray(point) && isValidMapCoordinates(point[1], point[0])
  );
  if (points.length === 0) return null;

  const latitudes = points.map((point) => point[1]);
  const longitudes = points.map((point) => point[0]);
  const latitude = (Math.min(...latitudes) + Math.max(...latitudes)) / 2;
  const longitude = (Math.min(...longitudes) + Math.max(...longitudes)) / 2;
  if (!isValidMapCoordinates(latitude, longitude)) return null;

  return {
    key: `mining-zone-${zone.id}`,
    source: 'mining_zone',
    sourceId: zone.id,
    latitude,
    longitude,
    label: zone.zone_code,
    location: zone.name,
    district: zone.district,
    river: zone.river_name,
    landmark: `${zone.area_ha} ha permission boundary`,
    alertStatus: zone.permit_status,
    note: demoNote(zone.is_demo),
    zoom: 13,
  };
}
