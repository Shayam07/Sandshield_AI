import React, { useEffect, useState } from 'react';
import { CheckCircle2, Crosshair, Download, ShieldAlert, Upload } from 'lucide-react';
import { api } from '../api/client';
import { PermissionBadge } from '../components/Badges';
import { MapFocusButton } from '../components/MapFocusButton';
import { SurveillanceMap } from '../components/SurveillanceMap';
import type {
 DetectionRecord,
 MapFocusTarget,
 MiningZone,
 MiningZoneCheckResponse,
 RiverStretch,
} from '../types';
import { mapTargetFromMiningZone } from '../utils/mapFocus';

interface MiningZonesPageProps {
 onViewOnMap: (target: MapFocusTarget) => void;
}

export const MiningZonesPage: React.FC<MiningZonesPageProps> = ({ onViewOnMap }) => {
 const [zones, setZones] = useState<MiningZone[]>([]);
 const [stretches, setStretches] = useState<RiverStretch[]>([]);
 const [detections, setDetections] = useState<DetectionRecord[]>([]);

 const [uploading, setUploading] = useState(false);
 const [uploadMsg, setUploadMsg] = useState<string | null>(null);
 const [uploadErr, setUploadErr] = useState<string | null>(null);

 const [lat, setLat] = useState('11.344');
 const [lng, setLng] = useState('77.720');
 const [radiusM, setRadiusM] = useState('250');
 const [riverFilter, setRiverFilter] = useState('');
 const [checkResult, setCheckResult] = useState<MiningZoneCheckResponse | null>(null);
 const [checking, setChecking] = useState(false);

 const loadAll = async () => {
 const [zn, rv, dt] = await Promise.all([api.getMiningZones(), api.getRivers(), api.getDetections()]);
 setZones(zn);
 setStretches(rv);
 setDetections(dt);
 };

 useEffect(() => {
 loadAll();
 }, []);

 const handleUploadGeojson = async (file: File | null) => {
 if (!file) return;
 setUploading(true);
 setUploadMsg(null);
 setUploadErr(null);
 try {
 const added = await api.uploadMiningZones(file);
 setZones((prev) => [...prev, ...added]);
 setUploadMsg(`Imported ${added.length} polygon boundary record(s) from ${file.name}.`);
 } catch (err) {
 setUploadErr(err instanceof Error ? err.message : 'GeoJSON upload failed.');
 } finally {
 setUploading(false);
 }
 };

 const downloadSampleGeojson = () => {
 const sample = {
 type: 'FeatureCollection',
 features: [
 {
 type: 'Feature',
 properties: {
 name: 'Erode Sample Uploaded Demo Zone (Synthetic)',
 river_name: 'Kaveri River',
 district: 'Erode',
 permit_status: 'approved_demo',
 valid_from: '2026-01-01',
 valid_until: '2027-12-31',
 max_depth_m: 2.5,
 },
 geometry: {
 type: 'Polygon',
 coordinates: [
 [
 [77.735, 11.355],
 [77.747, 11.355],
 [77.747, 11.365],
 [77.735, 11.365],
 [77.735, 11.355],
 ],
 ],
 },
 },
 ],
 };
 const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/geo+json' });
 const url = URL.createObjectURL(blob);
 const a = document.createElement('a');
 a.href = url;
 a.download = 'sample_mining_zone_demo.geojson';
 a.click();
 URL.revokeObjectURL(url);
 };

 const handleCheckPoint = async () => {
 setChecking(true);
 try {
 const res = await api.checkMiningZone({
 latitude: Number(lat),
 longitude: Number(lng),
 radius_m: Number(radiusM),
 river_name: riverFilter || undefined,
 });
 setCheckResult(res);
 } finally {
 setChecking(false);
 }
 };

 return (
 <div className="space-y-6">
 {/* Disclaimer Banner */}
 <div className="rounded-md bg-[#fbf6ea] border border-[#ead9a8] p-4 flex items-start gap-3 text-xs text-[#9a6708]">
 <ShieldAlert className="w-5 h-5 text-[#c48a1d] shrink-0 mt-0.5" />
 <div>
 <strong className="text-[#9a6708]">Permission Boundary Scope Notice:</strong> Preloaded mining boundaries are
 explicitly labelled synthetic demonstration polygons. A detection falling outside an uploaded polygon does{' '}
 <strong>not</strong> conclusively establish illegal mining—local permits or unuploaded records may apply.
 </div>
 </div>

 {/* Upload + Point-in-Polygon Verification */}
 <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
 <div className="rounded-md bg-white border border-[#d7dfdc] p-5 space-y-4">
 <div className="flex items-center justify-between gap-2">
 <div>
 <h2 className="text-sm font-semibold text-[#142625]">Upload Approved Mining Zones (GeoJSON)</h2>
 <p className="text-xs text-[#4b5f5d] mt-0.5">
 Import Polygon or MultiPolygon GeoJSON features to overlay and verify detections.
 </p>
 </div>
 <button
 onClick={downloadSampleGeojson}
 className="px-3 py-1.5 rounded-lg bg-[#f0f3f1] hover:bg-[#e6ecea] text-xs text-[#1f6a5a] inline-flex items-center gap-1.5 shrink-0"
 >
 <Download className="w-3.5 h-3.5" /> Sample GeoJSON
 </button>
 </div>

 <label className="flex flex-col items-center justify-center p-6 rounded-md bg-[#f6f7f5] border border-dashed border-[#c8d5d1] hover:border-[#6ea99a] cursor-pointer transition-colors">
 <Upload className="w-6 h-6 text-[#1f6a5a] mb-2" />
 <span className="text-xs font-medium text-[#1f3331]">
 {uploading ? 'Validating & Importing GeoJSON...' : 'Click to select .geojson or .json boundary file'}
 </span>
 <span className="text-[11px] text-[#6f7f7c] mt-1">Validates Polygon/MultiPolygon topology via Shapely</span>
 <input
 type="file"
 accept=".geojson,.json,application/geo+json,application/json"
 onChange={(e) => handleUploadGeojson(e.target.files?.[0] || null)}
 className="hidden"
 />
 </label>

 {uploadMsg && (
 <div className="p-3 rounded-lg bg-[#edf5f2] border border-[#b9d5ce] text-xs text-[#185447] flex items-center gap-2">
 <CheckCircle2 className="w-4 h-4 shrink-0" /> {uploadMsg}
 </div>
 )}
 {uploadErr && (
 <div className="p-3 rounded-lg bg-[#fbf1f1] border border-[#efcaca] text-xs text-[#b84a4a]">
 {uploadErr}
 </div>
 )}
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-5 space-y-4">
 <div>
 <h2 className="text-sm font-semibold text-[#142625]">Spatial Point-in-Polygon & Buffer Check</h2>
 <p className="text-xs text-[#4b5f5d] mt-0.5">
 Test any detection coordinate and buffer radius against currently loaded boundary polygons.
 </p>
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
 <div>
 <label className="block text-[11px] text-[#4b5f5d] mb-1">Latitude</label>
 <input
 value={lat}
 onChange={(e) => setLat(e.target.value)}
 className="w-full rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs font-mono text-[#142625]"
 />
 </div>
 <div>
 <label className="block text-[11px] text-[#4b5f5d] mb-1">Longitude</label>
 <input
 value={lng}
 onChange={(e) => setLng(e.target.value)}
 className="w-full rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs font-mono text-[#142625]"
 />
 </div>
 <div>
 <label className="block text-[11px] text-[#4b5f5d] mb-1">Buffer (m)</label>
 <input
 value={radiusM}
 onChange={(e) => setRadiusM(e.target.value)}
 className="w-full rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs font-mono text-[#142625]"
 />
 </div>
 <div>
 <label className="block text-[11px] text-[#4b5f5d] mb-1">River Scope</label>
 <input
 value={riverFilter}
 onChange={(e) => setRiverFilter(e.target.value)}
 placeholder="Optional"
 className="w-full rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625]"
 />
 </div>
 </div>

 <button
 disabled={checking}
 onClick={handleCheckPoint}
 className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1f6a5a] hover:bg-[#185447] text-white text-xs font-semibold"
 >
 <Crosshair className="w-4 h-4" />
 {checking ? 'Evaluating Spatial Overlap...' : 'Run Boundary Verification'}
 </button>

 {checkResult && (
 <div className="p-3.5 rounded-lg bg-[#f6f7f5] border border-[#d7dfdc] space-y-2 text-xs">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <PermissionBadge status={checkResult.status} />
 {checkResult.matched_zone_code && (
 <span className="font-mono text-[#1f6a5a]">
 Nearest/Matched: {checkResult.matched_zone_code}
 {checkResult.distance_to_nearest_zone_m !== null &&
 ` (${checkResult.distance_to_nearest_zone_m} m)`}
 </span>
 )}
 </div>
 <p className="text-[#3f5250] leading-relaxed">{checkResult.overlap_assessment}</p>
 </div>
 )}
 </div>
 </div>

 {/* Map + Zones Table */}
 <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
 <div className="xl:col-span-3">
 <SurveillanceMap
 stretches={stretches}
 zones={zones}
 detections={detections}
 showCorridors={false}
 heightClass="h-[420px]"
 />
 </div>

 <div className="xl:col-span-2 rounded-md bg-white border border-[#d7dfdc] p-4 space-y-3 max-h-[420px] overflow-y-auto">
 <h3 className="text-sm font-semibold text-[#142625]">Loaded Permission Boundaries ({zones.length})</h3>
 <div className="space-y-2.5">
 {zones.map((z) => (
 <div key={z.id} className="p-3 rounded-lg bg-[#f6f7f5] border border-[#d7dfdc] text-xs space-y-1">
 <div className="flex items-center justify-between gap-2">
 <span className="font-mono text-[#1f6a5a]">{z.zone_code}</span>
 <span className="px-2 py-0.5 rounded bg-[#f0f3f1] text-[#3f5250] text-[11px]">
 {z.permit_status}
 </span>
 </div>
 <div className="font-medium text-[#142625]">{z.name}</div>
 <div className="text-[#4b5f5d]">
 {z.river_name} · {z.district} · {z.area_ha} ha
 </div>
 <div className="text-[11px] text-[#6f7f7c]">{z.source_note}</div>
 <div className="pt-1">
 <MapFocusButton
 target={mapTargetFromMiningZone(z)}
 onViewOnMap={onViewOnMap}
 label="Locate"
 />
 </div>
 </div>
 ))}
 </div>
 </div>
 </div>
 </div>
 );
};
