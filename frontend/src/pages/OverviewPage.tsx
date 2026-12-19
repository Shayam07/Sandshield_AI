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
  low: '#10b981',
  medium: '#f59e0b',
  high: '#fb923c',
  critical: '#f43f5e',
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
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold">Demonstration scope: Tamil Nadu, India</span>
          <span>All preloaded rivers, districts, detections and alerts are SYNTHETIC demo records — not verified incidents.</span>
        </div>
      ) : (
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold">Live monitoring: Tamil Nadu, India</span>
          <span>Only records fetched or added by operators are shown. Detections are alerts for investigation, not proof of illegal mining.</span>
        </div>
      )}

      {!demoMode && !loading && stretches.length === 0 && (
        <div className="rounded-xl bg-white border border-dashed border-slate-300 px-4 py-5 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-900">No river stretches yet</div>
          <p className="text-xs text-slate-600 max-w-xl mx-auto">
            Live mode starts with an empty database. Add a river stretch and fetch a real Sentinel-2 image pair to see
            monitoring data here.
          </p>
          <button
            onClick={() => onNavigate('analysis')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Add a stretch and fetch live imagery <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[150px] flex-1">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">River Filter</label>
          <select
            value={river}
            onChange={(e) => setRiver(e.target.value)}
            className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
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
          <label className="block text-[11px] font-medium text-slate-600 mb-1">District Filter</label>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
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
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Risk Category</label>
          <select
            value={riskCategory}
            onChange={(e) => setRiskCategory(e.target.value)}
            className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
          >
            <option value="">All Risk Tiers</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Observation From</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Observation To</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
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
          className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Reset Filters
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">{error}</div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Monitored River Stretches</span>
            <Radar className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {loading ? '—' : overview?.monitored_stretches_count ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-emerald-600">
            {demoMode ? 'Demonstration corridors' : 'Active monitoring corridors'}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Suspicious Changes</span>
            <MapPin className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {loading ? '—' : overview?.suspicious_detections_count ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-600">
            {overview ? `${overview.total_detected_change_ha.toFixed(2)} ha flagged` : 'Flagged sites'}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>High-Priority Locations</span>
            <AlertOctagon className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-rose-700">
            {loading ? '—' : overview?.high_priority_count ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-600">High or Critical risk tier</div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Pending Verifications</span>
            <Clock className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-amber-700">
            {loading ? '—' : overview?.pending_verifications_count ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-600">Awaiting human review</div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Monitored Area</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {loading ? '—' : `${overview?.total_monitored_area_sq_km ?? 0} km²`}
          </div>
          <div className="mt-1 text-[11px] text-slate-600">Active corridor polygons</div>
        </div>
      </div>

      {/* Main Grid: Map Preview + Risk Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl bg-white border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {demoMode ? 'River Surveillance Map Preview (DEMO)' : 'River Surveillance Map Preview'}
              </h2>
              <p className="text-xs text-slate-600">
                Click any marker to inspect a flagged site or open the full interactive surveillance console.
              </p>
            </div>
            <button
              onClick={() => onNavigate('surveillance')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-700"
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

        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Risk Distribution</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Aggregated from active database detection records (heuristic 0–100 index).
            </p>
          </div>
          <div className="h-[230px] mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.risk_distribution || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fill: '#475569', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#475569', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a', fontSize: '12px' }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {(overview?.risk_distribution || []).map((entry) => (
                    <Cell key={entry.key} fill={RISK_BAR_COLORS[entry.key] || '#38bdf8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-600">Need custom comparison?</span>
            <button
              onClick={() => onNavigate('analysis')}
              className="text-emerald-700 hover:text-emerald-700 font-medium inline-flex items-center gap-1"
            >
              Launch Satellite Analysis <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Recent Detections & Triage Log */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl bg-white border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Recent Suspicious Change Detections</h2>
            <button
              onClick={() => onNavigate('reports')}
              className="text-xs text-emerald-700 hover:text-emerald-700 inline-flex items-center gap-1"
            >
              View All Reports <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 pr-3 font-medium">ID & Location</th>
                  <th className="py-2 pr-3 font-medium">River</th>
                  <th className="py-2 pr-3 font-medium">Risk</th>
                  <th className="py-2 pr-3 font-medium">Permission Check</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(overview?.recent_detections || []).map((d) => (
                  <tr
                    key={d.id}
                    onClick={() => onSelectDetectionForReport(d)}
                    className="hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="font-mono text-emerald-700">{d.detection_code}</div>
                      <div className="text-slate-800 font-medium">{d.location_name}</div>
                      <div className="mt-1">
                        <MapFocusButton
                          target={mapTargetFromDetection(d)}
                          onViewOnMap={onViewOnMap}
                          label="Locate"
                        />
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{d.river_name}</td>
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
                    <td colSpan={5} className="py-6 text-center text-slate-600">
                      No detections match the active filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Recent Inspection Activity</h2>
          <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {(overview?.recent_logs || []).map((log) => (
              <div key={log.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-emerald-700">{log.detection_code}</span>
                  <StatusBadge status={log.new_status} />
                </div>
                <div className="text-slate-800 font-medium">{log.location_name}</div>
                <div className="text-slate-600">{log.notes}</div>
                <div className="text-[11px] text-slate-500">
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
