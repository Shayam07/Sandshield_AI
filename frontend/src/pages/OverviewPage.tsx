import React, { useEffect, useState } from 'react';
import {
 AlertOctagon,
 ArrowUpRight,
 Clock,
 MapPin,
 Radar,
 RefreshCw,
 ShieldCheck,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';
import { PermissionBadge, RiskBadge, StatusBadge } from '../components/Badges';
import { MapFocusButton } from '../components/MapFocusButton';
import { SurveillanceMap } from '../components/SurveillanceMap';
import type {
 DetectionRecord,
 MapFocusTarget,
 MiningZone,
 NavSection,
 OverviewData,
 RiverStretch,
} from '../types';
import { mapTargetFromDetection } from '../utils/mapFocus';

interface OverviewPageProps {
 demoMode: boolean;
 onNavigate: (nav: NavSection) => void;
 onSelectDetectionForReport: (det: DetectionRecord) => void;
 onViewOnMap: (target: MapFocusTarget) => void;
}

const RISK_BAR_COLORS: Record<string, string> = {
 low: '#3f8f6b',
 medium: '#c48a1d',
 high: '#d46a2c',
 critical: '#c44b4b',
};

export const OverviewPage: React.FC<OverviewPageProps> = ({
 demoMode,
 onNavigate,
 onSelectDetectionForReport,
 onViewOnMap,
}) => {
 const [overview, setOverview] = useState<OverviewData | null>(null);
 const [stretches, setStretches] = useState<RiverStretch[]>([]);
 const [zones, setZones] = useState<MiningZone[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 const [river, setRiver] = useState('');
 const [district, setDistrict] = useState('');
 const [riskCategory, setRiskCategory] = useState('');
 const [dateFrom, setDateFrom] = useState('');
 const [dateTo, setDateTo] = useState('');

 const loadData = async () => {
 setLoading(true);
 setError(null);
 try {
 const [ov, rv, zn] = await Promise.all([
 api.getOverview({
 river: river || undefined,
 district: district || undefined,
 risk_category: riskCategory || undefined,
 date_from: dateFrom || undefined,
 date_to: dateTo || undefined,
 }),
 api.getRivers(),
 api.getMiningZones(),
 ]);
 setOverview(ov);
 setStretches(rv);
 setZones(zn);
 } catch (err) {
 setError(err instanceof Error ? err.message : 'Failed to load overview metrics.');
 } finally {
 setLoading(false);
 }
 };

 useEffect(() => {
 loadData();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [river, district, riskCategory, dateFrom, dateTo]);

 return (
 <div className="space-y-6">
 {demoMode ? (
 <div className="rounded-lg bg-[#edf5f2] border border-[#b9d5ce] px-4 py-3 text-xs text-[#173f36] flex flex-wrap items-center gap-x-4 gap-y-1">
 <span className="font-semibold">Demonstration scope: Tamil Nadu, India</span>
 <span>All preloaded rivers, districts, detections and alerts are SYNTHETIC demo records — not verified incidents.</span>
 </div>
 ) : (
 <div className="rounded-lg bg-[#f6f7f5] border border-[#d7dfdc] px-4 py-3 text-xs text-[#3f5250] flex flex-wrap items-center gap-x-4 gap-y-1">
 <span className="font-semibold">Live monitoring: Tamil Nadu, India</span>
 <span>Only records fetched or added by operators are shown. Detections are alerts for investigation, not proof of illegal mining.</span>
 </div>
 )}

 {!demoMode && !loading && stretches.length === 0 && (
 <div className="rounded-md bg-white border border-dashed border-[#c8d5d1] px-4 py-5 text-center space-y-3">
 <div className="text-sm font-semibold text-[#142625]">No river stretches yet</div>
 <p className="text-xs text-[#4b5f5d] max-w-xl mx-auto">
 Live mode starts with an empty database. Add a river stretch and fetch a real Sentinel-2 image pair to see
 monitoring data here.
 </p>
 <button
 onClick={() => onNavigate('analysis')}
 className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1f6a5a] hover:bg-[#185447] text-white text-xs font-semibold"
 >
 Add a stretch and fetch live imagery <ArrowUpRight className="w-3.5 h-3.5" />
 </button>
 </div>
 )}

 {/* Filter Toolbar */}
 <div className="rounded-md bg-white border border-[#d7dfdc] p-4 flex flex-wrap items-end gap-3">
 <div className="min-w-[150px] flex-1">
 <label className="block text-[11px] font-medium text-[#4b5f5d] mb-1">River Filter</label>
 <select
 value={river}
 onChange={(e) => setRiver(e.target.value)}
 className="w-full rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15"
 >
 <option value="">{demoMode ? 'All Rivers (Demo)' : 'All Rivers'}</option>
 {overview?.available_rivers.map((r) => (
 <option key={r} value={r}>
 {r}
 </option>
 ))}
 </select>
 </div>

 <div className="min-w-[150px] flex-1">
 <label className="block text-[11px] font-medium text-[#4b5f5d] mb-1">District Filter</label>
 <select
 value={district}
 onChange={(e) => setDistrict(e.target.value)}
 className="w-full rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15"
 >
 <option value="">All Districts</option>
 {overview?.available_districts.map((d) => (
 <option key={d} value={d}>
 {d}
 </option>
 ))}
 </select>
 </div>

 <div className="min-w-[140px] flex-1">
 <label className="block text-[11px] font-medium text-[#4b5f5d] mb-1">Risk Category</label>
 <select
 value={riskCategory}
 onChange={(e) => setRiskCategory(e.target.value)}
 className="w-full rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15"
 >
 <option value="">All Risk Tiers</option>
 <option value="critical">Critical</option>
 <option value="high">High</option>
 <option value="medium">Medium</option>
 <option value="low">Low</option>
 </select>
 </div>

 <div>
 <label className="block text-[11px] font-medium text-[#4b5f5d] mb-1">Observation From</label>
 <input
 type="date"
 value={dateFrom}
 onChange={(e) => setDateFrom(e.target.value)}
 className="rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15"
 />
 </div>

 <div>
 <label className="block text-[11px] font-medium text-[#4b5f5d] mb-1">Observation To</label>
 <input
 type="date"
 value={dateTo}
 onChange={(e) => setDateTo(e.target.value)}
 className="rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15"
 />
 </div>

 <button
 onClick={() => {
 setRiver('');
 setDistrict('');
 setRiskCategory('');
 setDateFrom('');
 setDateTo('');
 }}
 className="px-3 py-2 rounded-lg bg-[#f0f3f1] hover:bg-[#e6ecea] text-xs text-[#3f5250] inline-flex items-center gap-1.5"
 >
 <RefreshCw className="w-3.5 h-3.5" /> Reset Filters
 </button>
 </div>

 {error && (
 <div className="rounded-md bg-[#fbf1f1] border border-[#efcaca] p-4 text-sm text-[#b84a4a]">{error}</div>
 )}

 {/* KPI Cards */}
 <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="flex items-center justify-between text-xs text-[#4b5f5d]">
 <span>Monitored River Stretches</span>
 <Radar className="w-4 h-4 text-[#1f6a5a]" />
 </div>
 <div className="mt-2 text-2xl font-bold font-mono text-[#142625]">
 {loading ? '—' : overview?.monitored_stretches_count ?? 0}
 </div>
 <div className="mt-1 text-[11px] text-[#1f6a5a]">
 {demoMode ? 'Demonstration corridors' : 'Active monitoring corridors'}
 </div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="flex items-center justify-between text-xs text-[#4b5f5d]">
 <span>Suspicious Changes</span>
 <MapPin className="w-4 h-4 text-[#c48a1d]" />
 </div>
 <div className="mt-2 text-2xl font-bold font-mono text-[#142625]">
 {loading ? '—' : overview?.suspicious_detections_count ?? 0}
 </div>
 <div className="mt-1 text-[11px] text-[#4b5f5d]">
 {overview ? `${overview.total_detected_change_ha.toFixed(2)} ha flagged` : 'Flagged sites'}
 </div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="flex items-center justify-between text-xs text-[#4b5f5d]">
 <span>High-Priority Locations</span>
 <AlertOctagon className="w-4 h-4 text-[#c44b4b]" />
 </div>
 <div className="mt-2 text-2xl font-bold font-mono text-[#b84a4a]">
 {loading ? '—' : overview?.high_priority_count ?? 0}
 </div>
 <div className="mt-1 text-[11px] text-[#4b5f5d]">High or Critical risk tier</div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="flex items-center justify-between text-xs text-[#4b5f5d]">
 <span>Pending Verifications</span>
 <Clock className="w-4 h-4 text-[#1f6a5a]" />
 </div>
 <div className="mt-2 text-2xl font-bold font-mono text-[#9a6708]">
 {loading ? '—' : overview?.pending_verifications_count ?? 0}
 </div>
 <div className="mt-1 text-[11px] text-[#4b5f5d]">Awaiting human review</div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="flex items-center justify-between text-xs text-[#4b5f5d]">
 <span>Monitored Area</span>
 <ShieldCheck className="w-4 h-4 text-[#1f6a5a]" />
 </div>
 <div className="mt-2 text-2xl font-bold font-mono text-[#142625]">
 {loading ? '—' : `${overview?.total_monitored_area_sq_km ?? 0} km²`}
 </div>
 <div className="mt-1 text-[11px] text-[#4b5f5d]">Active corridor polygons</div>
 </div>
 </div>

 {/* Main Grid: Map Preview + Risk Chart */}
 <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
 <div className="xl:col-span-2 rounded-md bg-white border border-[#d7dfdc] p-4 space-y-3">
 <div className="flex items-center justify-between">
 <div>
 <h2 className="text-sm font-semibold text-[#142625]">
 {demoMode ? 'River Surveillance Map Preview (DEMO)' : 'River Surveillance Map Preview'}
 </h2>
 <p className="text-xs text-[#4b5f5d]">
 Click any marker to inspect a flagged site or open the full interactive surveillance console.
 </p>
 </div>
 <button
 onClick={() => onNavigate('surveillance')}
 className="inline-flex items-center gap-1 text-xs font-medium text-[#1f6a5a] hover:text-[#1f6a5a]"
 >
 Full Map <ArrowUpRight className="w-3.5 h-3.5" />
 </button>
 </div>
 <SurveillanceMap
 stretches={stretches.filter((s) => (!river || s.river_name === river) && (!district || s.district === district))}
 zones={zones}
 detections={overview?.recent_detections || []}
 onSelectDetection={onSelectDetectionForReport}
 heightClass="h-[340px]"
 />
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4 flex flex-col justify-between">
 <div>
 <h2 className="text-sm font-semibold text-[#142625]">Risk Distribution</h2>
 <p className="text-xs text-[#4b5f5d] mt-0.5">
 Aggregated from active database detection records (heuristic 0–100 index).
 </p>
 </div>
 <div className="h-[230px] mt-4">
 <ResponsiveContainer width="100%" height="100%">
 <BarChart data={overview?.risk_distribution || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
 <CartesianGrid strokeDasharray="3 3" stroke="#e6ecea" />
 <XAxis dataKey="category" tick={{ fill: '#5f716f', fontSize: 12 }} />
 <YAxis allowDecimals={false} tick={{ fill: '#5f716f', fontSize: 12 }} />
 <Tooltip
 contentStyle={{ backgroundColor: '#ffffff', borderColor: '#d7dfdc', color: '#142625', fontSize: '12px', borderRadius: '4px' }}
 />
 <Bar dataKey="count" radius={[6, 6, 0, 0]}>
 {(overview?.risk_distribution || []).map((entry) => (
 <Cell key={entry.key} fill={RISK_BAR_COLORS[entry.key] || '#3a7d89'} />
 ))}
 </Bar>
 </BarChart>
 </ResponsiveContainer>
 </div>
 <div className="pt-3 border-t border-[#d7dfdc] flex items-center justify-between text-xs">
 <span className="text-[#4b5f5d]">Need custom comparison?</span>
 <button
 onClick={() => onNavigate('analysis')}
 className="text-[#1f6a5a] hover:text-[#1f6a5a] font-medium inline-flex items-center gap-1"
 >
 Launch Satellite Analysis <ArrowUpRight className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>
 </div>

 {/* Recent Detections & Triage Log */}
 <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
 <div className="xl:col-span-2 rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="flex items-center justify-between mb-3">
 <h2 className="text-sm font-semibold text-[#142625]">Recent Suspicious Change Detections</h2>
 <button
 onClick={() => onNavigate('reports')}
 className="text-xs text-[#1f6a5a] hover:text-[#1f6a5a] inline-flex items-center gap-1"
 >
 View All Reports <ArrowUpRight className="w-3.5 h-3.5" />
 </button>
 </div>
 <div className="overflow-x-auto">
 <table className="w-full text-left text-xs">
 <thead>
 <tr className="border-b border-[#d7dfdc] text-[#4b5f5d]">
 <th className="py-2 pr-3 font-medium">ID & Location</th>
 <th className="py-2 pr-3 font-medium">River</th>
 <th className="py-2 pr-3 font-medium">Risk</th>
 <th className="py-2 pr-3 font-medium">Permission Check</th>
 <th className="py-2 font-medium">Status</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-[#d7dfdc]">
 {(overview?.recent_detections || []).map((d) => (
 <tr
 key={d.id}
 onClick={() => onSelectDetectionForReport(d)}
 className="hover:bg-[#f0f3f1] cursor-pointer transition-colors"
 >
 <td className="py-2.5 pr-3">
 <div className="font-mono text-[#1f6a5a]">{d.detection_code}</div>
 <div className="text-[#1f3331] font-medium">{d.location_name}</div>
 <div className="mt-1">
 <MapFocusButton
 target={mapTargetFromDetection(d)}
 onViewOnMap={onViewOnMap}
 label="Locate"
 />
 </div>
 </td>
 <td className="py-2.5 pr-3 text-[#3f5250]">{d.river_name}</td>
 <td className="py-2.5 pr-3">
 <RiskBadge category={d.risk_category} score={d.risk_score} />
 </td>
 <td className="py-2.5 pr-3">
 <PermissionBadge status={d.permission_status} />
 </td>
 <td className="py-2.5">
 <StatusBadge status={d.inspection_status} />
 </td>
 </tr>
 ))}
 {overview && overview.recent_detections.length === 0 && (
 <tr>
 <td colSpan={5} className="py-6 text-center text-[#4b5f5d]">
 No detections match the active filter criteria.
 </td>
 </tr>
 )}
 </tbody>
 </table>
 </div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4 space-y-3">
 <h2 className="text-sm font-semibold text-[#142625]">Recent Inspection Activity</h2>
 <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
 {(overview?.recent_logs || []).map((log) => (
 <div key={log.id} className="p-3 rounded-lg bg-[#f6f7f5] border border-[#d7dfdc] text-xs space-y-1">
 <div className="flex items-center justify-between">
 <span className="font-mono text-[#1f6a5a]">{log.detection_code}</span>
 <StatusBadge status={log.new_status} />
 </div>
 <div className="text-[#1f3331] font-medium">{log.location_name}</div>
 <div className="text-[#4b5f5d]">{log.notes}</div>
 <div className="text-[11px] text-[#6f7f7c]">
 {log.reviewer_role} · {new Date(log.created_at).toLocaleString()}
 </div>
 </div>
 ))}
 </div>
 </div>
 </div>
 </div>
 );
};
