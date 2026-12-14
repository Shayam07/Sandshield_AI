export type NavSection =
  | 'overview'
  | 'surveillance'
  | 'analysis'
  | 'reports'
  | 'zones'
  | 'environmental'
  | 'evidence'
  | 'settings';

export type RiskCategory = 'low' | 'medium' | 'high' | 'critical';

export interface RiskFactorItem {
  key: string;
  label: string;
  score: number;
  max_score: number;
  weight_pct: number;
  explanation: string;
}

export interface RiskAssessment {
  risk_score: number;
  risk_category: RiskCategory;
  factors: RiskFactorItem[];
  data_quality_score: number;
  uncertainty_indicators: string[];
  scoring_method: string;
  human_verification_warning: string;
}

export interface RiskWeights {
  change_magnitude: number;
  repeated_activity: number;
  channel_proximity: number;
  permission_status: number;
  historical_activity: number;
  evidence_reliability: number;
}

export interface InspectionLog {
  id: number;
  previous_status: string | null;
  new_status: string;
  reviewer_role: string;
  notes: string;
  created_at: string;
}

export interface DetectedRegion {
  region_id: string;
  bbox: [number, number, number, number];
  area_px: number;
  area_m2: number;
  mean_intensity_delta: number;
  sand_index_delta: number;
  label_hint: string;
}

export interface DetectionRecord {
  id: number;
  detection_code: string;
  river_stretch_id: number | null;
  location_name: string;
  river_name: string;
  district: string;
  latitude: number;
  longitude: number;
  before_date: string;
  after_date: string;
  change_area_m2: number;
  exposed_sand_delta_pct: number;
  confidence_score: number;
  risk_score: number;
  risk_category: RiskCategory;
  permission_status: string;
  matched_zone_code: string | null;
  inspection_status: string;
  methodology: string;
  factor_breakdown: RiskFactorItem[];
  uncertainty_notes: string;
  regions: DetectedRegion[];
  before_image_url: string;
  after_image_url: string;
  overlay_image_url: string;
  heatmap_image_url: string;
  summary: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  inspection_logs: InspectionLog[];
}

export interface RiverStretch {
  id: number;
  code: string;
  name: string;
  river_name: string;
  district: string;
  state: string;
  length_km: number;
  monitored_area_sq_km: number;
  center_lat: number;
  center_lng: number;
  geometry_geojson: {
    type: 'LineString';
    coordinates: number[][];
  };
  boundary_geojson?: {
    type: 'Polygon';
    coordinates: number[][][];
  } | null;
  description: string;
  is_demo: boolean;
  detection_count: number;
  high_priority_count: number;
}

export interface SatelliteObservation {
  id: number;
  obs_code: string;
  river_stretch_id: number;
  sensor: string;
  acquisition_date: string;
  cloud_cover_pct: number;
  resolution_m: number;
  image_url: string;
  width_px: number;
  height_px: number;
  data_source: string;
  is_demo: boolean;
}

export interface SentinelStatus {
  configured: boolean;
  provider: string;
  missing_env: string[];
  setup_url: string;
  token_url: string;
  max_cloud_pct: number;
  public_fallback: boolean;
  live_source: string;
  demo_mode: boolean;
}

export interface SentinelSceneInfo {
  scene_id: string | null;
  acquisition_date: string;
  cloud_cover_pct: number;
  bbox: number[];
  window: string[];
  scene_found_by_catalog: boolean;
}

export interface SentinelAcquireResponse {
  provider: string;
  live_source: string;
  observations: SatelliteObservation[];
  scenes: SentinelSceneInfo[];
  limitations: string[];
}

export interface MiningZone {
  id: number;
  zone_code: string;
  name: string;
  river_name: string;
  district: string;
  permit_status: string;
  valid_from: string | null;
  valid_until: string | null;
  max_depth_m: number | null;
  area_ha: number;
  geometry_geojson: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: any;
  };
  source_note: string;
  is_demo: boolean;
}

export interface MiningZoneCheckResponse {
  status: string;
  matched_zone_code: string | null;
  matched_zone_name: string | null;
  permit_status: string | null;
  distance_to_nearest_zone_m: number | null;
  overlap_assessment: string;
  disclaimer: string;
}

export interface EnvironmentalMetric {
  id: number;
  river_stretch_id: number;
  river_name: string;
  stretch_name: string;
  observation_date: string;
  exposed_sand_ha: number;
  channel_shift_m: number;
  bank_erosion_index: number;
  turbidity_proxy: number;
  vegetation_loss_ha: number;
  indicator_note: string;
  is_demo: boolean;
}

export interface OverviewData {
  demo_mode: boolean;
  disclaimer: string;
  monitored_stretches_count: number;
  suspicious_detections_count: number;
  high_priority_count: number;
  pending_verifications_count: number;
  total_monitored_area_sq_km: number;
  total_detected_change_ha: number;
  risk_distribution: { category: string; key: string; count: number }[];
  status_distribution: { status: string; count: number }[];
  recent_detections: DetectionRecord[];
  recent_logs: {
    id: number;
    detection_id: number;
    detection_code: string;
    location_name: string;
    new_status: string;
    reviewer_role: string;
    notes: string;
    created_at: string;
  }[];
  available_rivers: string[];
  available_districts: string[];
}

export interface CompareAnalysisResponse {
  methodology: string;
  is_baseline_model: boolean;
  validation: {
    valid: boolean;
    before_dimensions: [number, number];
    after_dimensions: [number, number];
    dimensions_matched: boolean;
    alignment_shift_px: [number, number];
    alignment_applied: boolean;
    alignment_quality: string;
    cloud_glint_pct: number;
    illumination_normalized: boolean;
    warnings: string[];
  };
  metrics: {
    changed_pixels: number;
    total_pixels: number;
    change_ratio_pct: number;
    estimated_area_m2: number;
    exposed_sand_delta_pct: number;
    statistical_confidence: number;
  };
  regions: DetectedRegion[];
  images: {
    before_url: string;
    after_url: string;
    overlay_url: string;
    heatmap_url: string;
  };
  permission_verification: MiningZoneCheckResponse;
  risk_assessment: RiskAssessment;
  summary: string;
  limitations: string[];
  saved_detection: DetectionRecord | null;
  disclaimer: string;
}
