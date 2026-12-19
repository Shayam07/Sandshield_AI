import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Eye, FileDown, Layers, Search } from 'lucide-react';
import { api, mediaUrl } from '../api/client';
import { PermissionBadge, RiskBadge, StatusBadge } from '../components/Badges';
import { SurveillanceMap } from '../components/SurveillanceMap';
import type { DetectionRecord, MapFocusTarget, MiningZone, NavSection, RiverStretch } from '../types';
import {
 isValidMapCoordinates,
 mapTargetFromDetection,
 mapTargetFromRiverStretch,
} from '../utils/mapFocus';

interface SurveillancePageProps {
 onNavigate: (nav: NavSection) => void;
 onSelectDetectionForReport: (det: DetectionRecord) => void;
 onViewOnMap: (target: MapFocusTarget) => void;
 mapFocusTarget?: MapFocusTarget | null;
 onClearMapFocus?: () => void;
}

export const SurveillancePage: React.FC<SurveillancePageProps> = ({
 onNavigate,
 onSelectDetectionForReport,
 onViewOnMap,
 mapFocusTarget = null,
 onClearMapFocus,
}) => {
 const [stretches, setStretches] = useState<RiverStretch[]>([]);
 const [zones, setZones] = useState<MiningZone[]>([]);
 const [detections, setDetections] = useState<DetectionRecord[]>([]);
 const [selected, setSelected] = useState<DetectionRecord | null>(null);
 const [focusCoords, setFocusCoords] = useState<[number, number] | null>(null);

 const [search, setSearch] = useState('');
 const [riskFilter, setRiskFilter] = useState('');
 const [dateFrom, setDateFrom] = useState('');
 const [showStretches, setShowStretches] = useState(true);
 const [showCorridors, setShowCorridors] = useState(true);
 const [showZones, setShowZones] = useState(true);
 const [showDetections, setShowDetections] = useState(true);

 useEffect(() => {
 Promise.all([api.getRivers(), api.getMiningZones(), api.getDetections()]).then(([rv, zn, dt]) => {
 setStretches(rv);
 setZones(zn);
 setDetections(dt);
 if (dt.length > 0) {
 setSelected(dt[0]);
 }
 });
 }, []);

 const filteredDetections = useMemo(() => {
 return detections.filter((d) => {
 if (riskFilter && d.risk_category !== riskFilter) return false;
 if (dateFrom && d.after_date < dateFrom) return false;
 if (search.trim()) {
 const q = search.toLowerCase();
 return (
 d.location_name.toLowerCase().includes(q) ||
 d.river_name.toLowerCase().includes(q) ||
 d.district.toLowerCase().includes(q) ||
 d.detection_code.toLowerCase().includes(q)
 );
 }
 return true;
 });
 }, [detections, riskFilter, dateFrom, search]);

 useEffect(() => {
 if (!mapFocusTarget) {
 setFocusCoords(null);
 return;
 }
 if (!isValidMapCoordinates(mapFocusTarget.latitude, mapFocusTarget.longitude)) {
 setFocusCoords(null);
 return;
 }
 setFocusCoords([mapFocusTarget.latitude, mapFocusTarget.longitude]);
 if (mapFocusTarget.source === 'detection' && mapFocusTarget.sourceId != null) {
 const match = detections.find((d) => d.id === mapFocusTarget.sourceId);
 if (match) setSelected(match);
 }
 }, [mapFocusTarget, detections]);

 const handlePickDetection = (det: DetectionRecord) => {
 setSelected(det);
 const target = mapTargetFromDetection(det);
 setFocusCoords(target ? [target.latitude, target.longitude] : null);
 if (target) onViewOnMap(target);
 };

 return (
 <div className="space-y-5">
 {/* Controls Bar */}
 <div className="rounded-md bg-white border border-[#d7dfdc] p-4 flex flex-wrap items-center justify-between gap-4">
 <div className="flex flex-wrap items-center gap-3 flex-1">
 <div className="relative min-w-[220px] flex-1 max-w-sm">
 <Search className="w-4 h-4 text-[#4b5f5d] absolute left-3 top-2.5" />
 <input
 type="text"
 value={search}
 onChange={(e) => setSearch(e.target.value)}
 placeholder="Search river, district, location, or ID..."
 className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15"
 />
 </div>

 <select
 value={riskFilter}
 onChange={(e) => setRiskFilter(e.target.value)}
 className="rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15"
 >
 <option value="">All Risk Tiers</option>
 <option value="critical">Critical</option>
 <option value="high">High</option>
 <option value="medium">Medium</option>
 <option value="low">Low</option>
 </select>

 <input
 type="date"
 value={dateFrom}
 onChange={(e) => setDateFrom(e.target.value)}
 className="rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15"
 title="Filter observations after date"
 />
 </div>

 {/* Layer Controls */}
 <div className="flex flex-wrap items-center gap-3 text-xs">
 <span className="inline-flex items-center gap-1 text-[#4b5f5d] font-medium">
 <Layers className="w-3.5 h-3.5 text-[#1f6a5a]" /> Layers:
 </span>
 {[
 { label: 'Stretches', state: showStretches, set: setShowStretches },
 { label: 'Corridors', state: showCorridors, set: setShowCorridors },
 { label: 'Mining Zones', state: showZones, set: setShowZones },
 { label: 'Detections', state: showDetections, set: setShowDetections },
 ].map((layer) => (
 <label key={layer.label} className="inline-flex items-center gap-1.5 cursor-pointer text-[#3f5250]">
 <input
 type="checkbox"
 checked={layer.state}
 onChange={(e) => layer.set(e.target.checked)}
 className="rounded border-[#8fa3a0] bg-white text-[#1f6a5a] focus:ring-2 focus:ring-[#1f6a5a]/15"
 />
 {layer.label}
 </label>
 ))}
 </div>
 </div>

 {/* Main Split: Map + Location Detail Panel */}
 <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
 <div className="xl:col-span-2 space-y-3">
 <SurveillanceMap
 stretches={stretches}
 zones={zones}
 detections={filteredDetections}
 selectedDetectionId={selected?.id}
 onSelectDetection={handlePickDetection}
 showStretches={showStretches}
 showCorridors={showCorridors}
 showZones={showZones}
 showDetections={showDetections}
 heightClass="h-[520px]"
 focusCoords={focusCoords}
 focusTarget={mapFocusTarget}
 onClearFocus={onClearMapFocus}
 />

 {/* Quick River Jump Strip */}
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
 {stretches.map((s) => (
 <button
 key={s.id}
 onClick={() => {
 const target = mapTargetFromRiverStretch(s);
 setFocusCoords(
 target ? [target.latitude, target.longitude] : null
 );
 if (target) onViewOnMap(target);
 }}
 className="text-left p-3 rounded-lg bg-white hover:bg-[#edf5f2] border border-[#d7dfdc] hover:border-[#9fc4b9] transition-colors"
 >
 <div className="text-[11px] font-mono text-[#1f6a5a]">{s.code}</div>
 <div className="text-xs font-semibold text-[#142625] truncate">{s.river_name}</div>
 <div className="text-[11px] text-[#4b5f5d] mt-0.5">
 {s.district} · {s.length_km} km
 </div>
 </button>
 ))}
 </div>
 </div>

 {/* Detail Side Panel */}
 <div className="rounded-md bg-white border border-[#d7dfdc] p-4 flex flex-col justify-between space-y-4">
 {selected ? (
 <>
 <div className="space-y-3">
 <div className="flex items-start justify-between gap-2">
 <div>
 <div className="text-[11px] font-mono text-[#1f6a5a]">{selected.detection_code}</div>
 <h3 className="text-base font-semibold text-[#142625] mt-0.5">{selected.location_name}</h3>
 <p className="text-xs text-[#4b5f5d]">
 {selected.river_name} · {selected.district}
 </p>
 </div>
 <RiskBadge category={selected.risk_category} score={selected.risk_score} />
 </div>

 <div className="grid grid-cols-2 gap-2.5 text-xs">
 <div className="p-2.5 rounded-lg bg-[#f6f7f5] border border-[#d7dfdc]">
 <div className="text-[#4b5f5d]">Coordinates</div>
 <div className="font-mono text-[#142625] mt-0.5">
 {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}
 </div>
 </div>
 <div className="p-2.5 rounded-lg bg-[#f6f7f5] border border-[#d7dfdc]">
 <div className="text-[#4b5f5d]">Last Observation</div>
 <div className="font-mono text-[#142625] mt-0.5">{selected.after_date}</div>
 </div>
 <div className="p-2.5 rounded-lg bg-[#f6f7f5] border border-[#d7dfdc]">
 <div className="text-[#4b5f5d]">Est. Change Area</div>
 <div className="font-mono text-[#142625] mt-0.5">
 {(selected.change_area_m2 / 10000).toFixed(2)} ha
 </div>
 </div>
 <div className="p-2.5 rounded-lg bg-[#f6f7f5] border border-[#d7dfdc]">
 <div className="text-[#4b5f5d]">Evidence Status</div>
 <div className="text-[#1f6a5a] font-medium mt-0.5">Before/After + Overlay Ready</div>
 </div>
 </div>

 <div className="space-y-2 text-xs">
 <div className="flex items-center justify-between">
 <span className="text-[#4b5f5d]">Inspection Status</span>
 <StatusBadge status={selected.inspection_status} />
 </div>
 <div className="flex items-center justify-between gap-2">
 <span className="text-[#4b5f5d] shrink-0">Permission Check</span>
 <PermissionBadge status={selected.permission_status} />
 </div>
 </div>

 <div className="rounded-lg overflow-hidden border border-[#d7dfdc] bg-[#f6f7f5]">
 <img
 src={mediaUrl(selected.overlay_image_url)}
 alt="Detected change overlay"
 className="w-full h-40 object-cover"
 />
 <div className="px-3 py-1.5 text-[11px] text-[#4b5f5d] border-t border-[#d7dfdc]">
 Baseline CV Change Overlay ({selected.before_date} → {selected.after_date})
 </div>
 </div>

 <p className="text-xs text-[#3f5250] leading-relaxed">{selected.summary}</p>
 </div>

 <div className="space-y-2 pt-2 border-t border-[#d7dfdc]">
 <button
 onClick={() => onSelectDetectionForReport(selected)}
 className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#1f6a5a] hover:bg-[#185447] text-white text-xs font-semibold transition-colors"
 >
 <Eye className="w-4 h-4" /> Open Full Detection Dossier
 </button>
 <div className="grid grid-cols-2 gap-2">
 <button
 onClick={() => onNavigate('analysis')}
 className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#f0f3f1] hover:bg-[#e6ecea] text-[#1f3331] text-xs font-medium"
 >
 <ExternalLink className="w-3.5 h-3.5" /> Re-Analyze
 </button>
 <a
 href={api.evidencePdfUrl(selected.id)}
 target="_blank"
 rel="noreferrer"
 className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#f0f3f1] hover:bg-[#e6ecea] text-[#1f3331] text-xs font-medium"
 >
 <FileDown className="w-3.5 h-3.5" /> PDF Report
 </a>
 </div>
 </div>
 </>
 ) : (
 <div className="text-xs text-[#4b5f5d] text-center py-12">
 Select any marker on the map to inspect site telemetry and evidence.
 </div>
 )}
 </div>
 </div>
 </div>
 );
};
