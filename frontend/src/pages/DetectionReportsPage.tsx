import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { api, getStoredUser, mediaUrl } from '../api/client';
import { PermissionBadge, RiskBadge, StatusBadge } from '../components/Badges';
import { MapFocusButton } from '../components/MapFocusButton';
import type { DetectionRecord, MapFocusTarget, RiskAssessment, RiskWeights } from '../types';
import { mapTargetFromDetection } from '../utils/mapFocus';

interface DetectionReportsPageProps {
  initialSelectedDetection?: DetectionRecord | null;
  onViewOnMap: (target: MapFocusTarget) => void;
}

const STATUS_OPTIONS = [
  'Newly detected',
  'Under review',
  'Field verification required',
  'Verified by authorized reviewer',
  'Closed',
];

const DEFAULT_WEIGHTS: RiskWeights = {
  change_magnitude: 25,
  repeated_activity: 15,
  channel_proximity: 20,
  permission_status: 20,
  historical_activity: 10,
  evidence_reliability: 10,
};

export const DetectionReportsPage: React.FC<DetectionReportsPageProps> = ({
  initialSelectedDetection,
  onViewOnMap,
}) => {
  const [detections, setDetections] = useState<DetectionRecord[]>([]);
  const [selected, setSelected] = useState<DetectionRecord | null>(initialSelectedDetection || null);
  const [loading, setLoading] = useState(true);

  const [riskFilter, setRiskFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [newStatus, setNewStatus] = useState('');
  const [reviewerRole, setReviewerRole] = useState(
    () => getStoredUser()?.name || 'District Environmental Inspector'
  );
  const [reviewNotes, setReviewNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [weights, setWeights] = useState<RiskWeights>(DEFAULT_WEIGHTS);
  const [simulatedRisk, setSimulatedRisk] = useState<RiskAssessment | null>(null);

  const loadReports = async () => {
    setLoading(true);
    try {
      const rows = await api.getDetections({
        risk_category: riskFilter || undefined,
        status: statusFilter || undefined,
        search: search || undefined,
      });
      setDetections(rows);
      if (initialSelectedDetection) {
        const match = rows.find((r) => r.id === initialSelectedDetection.id);
        if (match) {
          setSelected(match);
          setNewStatus(match.inspection_status);
        }
      } else if (rows.length > 0 && !selected) {
        setSelected(rows[0]);
        setNewStatus(rows[0].inspection_status);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [riskFilter, statusFilter, search]);

  useEffect(() => {
    if (initialSelectedDetection) {
      setSelected(initialSelectedDetection);
      setNewStatus(initialSelectedDetection.inspection_status);
      setSimulatedRisk(null);
    }
  }, [initialSelectedDetection]);

  const handleSelectRow = async (row: DetectionRecord) => {
    setSelected(row);
    setNewStatus(row.inspection_status);
    setSimulatedRisk(null);
    setStatusMessage(null);
    try {
      const fresh = await api.getDetection(row.id);
      setSelected(fresh);
      setNewStatus(fresh.inspection_status);
    } catch {
      // keep existing row
    }
  };

  const handleUpdateStatus = async () => {
    if (!selected || !newStatus) return;
    setSavingStatus(true);
    setStatusMessage(null);
    try {
      const updated = await api.updateDetectionStatus(selected.id, {
        inspection_status: newStatus,
        reviewer_role: reviewerRole,
        notes: reviewNotes,
      });
      setSelected(updated);
      setDetections((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setReviewNotes('');
      setStatusMessage(`Inspection status persisted as "${updated.inspection_status}".`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleRecalculateRisk = async (nextWeights: RiskWeights) => {
    setWeights(nextWeights);
    if (!selected) return;
    try {
      const res = await api.recalculateRisk(selected.id, nextWeights);
      setSimulatedRisk(res);
      const fresh = await api.getDetection(selected.id);
      setSelected(fresh);
      setDetections((prev) => prev.map((d) => (d.id === fresh.id ? fresh : d)));
    } catch {
      // ignore
    }
  };

  const activeFactors = simulatedRisk ? simulatedRisk.factors : selected?.factor_breakdown || [];
  const activeScore = simulatedRisk ? simulatedRisk.risk_score : selected?.risk_score || 0;
  const activeCategory = simulatedRisk ? simulatedRisk.risk_category : selected?.risk_category || 'low';

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-600 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search report ID, river, district, or site..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900"
          />
        </div>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
        >
          <option value="">All Risk Tiers</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
        >
          <option value="">All Verification Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="xl:col-span-5 rounded-xl bg-white border border-slate-200 shadow-sm p-3 space-y-2 max-h-[820px] overflow-y-auto">
          <div className="px-2 py-1 text-xs font-semibold text-slate-600">
            Detection Reports ({loading ? '...' : detections.length})
          </div>
          {detections.map((d) => (
            <div
              key={d.id}
              className={`w-full p-3.5 rounded-lg border transition-colors flex items-start gap-3 ${
                selected?.id === d.id
                  ? 'bg-emerald-50 border-emerald-400'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => handleSelectRow(d)}
                className="flex-1 min-w-0 text-left space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-emerald-700">{d.detection_code}</span>
                  <RiskBadge category={d.risk_category} score={d.risk_score} />
                </div>
                <div className="text-sm font-medium text-slate-900">{d.location_name}</div>
                <div className="text-xs text-slate-600">
                  {d.river_name} · {d.district} · {d.before_date} → {d.after_date}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={d.inspection_status} />
                  <PermissionBadge status={d.permission_status} />
                </div>
              </button>
              <MapFocusButton
                target={mapTargetFromDetection(d)}
                onViewOnMap={onViewOnMap}
                label="Map"
                className="shrink-0"
              />
            </div>
          ))}
          {!loading && detections.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-600">No reports match your filters.</div>
          )}
        </div>

        {/* Right Dossier */}
        <div className="xl:col-span-7 space-y-5">
          {selected ? (
            <>
              <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-emerald-700">
                      {selected.detection_code} {selected.is_demo ? '· DEMO RECORD' : ''}
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 mt-0.5">{selected.location_name}</h2>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {selected.river_name} · {selected.district} · Coordinates:{' '}
                      <span className="font-mono text-slate-800">
                        {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <RiskBadge category={activeCategory} score={activeScore} />
                    <MapFocusButton
                      target={selected ? mapTargetFromDetection(selected) : null}
                      onViewOnMap={onViewOnMap}
                    />
                    <a
                      href={api.evidencePdfUrl(selected.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <FileDown className="w-3.5 h-3.5" /> Download PDF
                    </a>
                  </div>
                </div>

                {/* Human Verification Warning */}
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>
                    All suspicious detections require authorized human field verification. Heuristic risk scores do not
                    constitute legal proof of unauthorized extraction.
                  </span>
                </div>

                {/* Imagery Trio */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: `Before (${selected.before_date})`, url: selected.before_image_url },
                    { label: `After (${selected.after_date})`, url: selected.after_image_url },
                    { label: 'Change Overlay', url: selected.overlay_image_url },
                  ].map((img) => (
                    <div key={img.label} className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                      <img src={mediaUrl(img.url)} alt={img.label} className="w-full h-36 object-cover" />
                      <div className="px-2.5 py-1.5 text-[11px] text-slate-700 border-t border-slate-200">
                        {img.label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Explainable Risk Factors + Interactive Weights */}
                <div className="pt-2 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
                      Explainable Risk Factor Breakdown
                    </div>
                    {simulatedRisk && (
                      <button
                        onClick={() => {
                          setWeights(DEFAULT_WEIGHTS);
                          setSimulatedRisk(null);
                        }}
                        className="text-xs text-emerald-700 hover:underline"
                      >
                        Reset Default Weights
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {activeFactors.map((f) => (
                      <div key={f.key} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">{f.label}</span>
                          <span className="font-mono text-emerald-700">
                            {f.score.toFixed(1)} / {f.max_score.toFixed(1)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(100, (f.score / Math.max(1, f.max_score)) * 100)}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-600">{f.explanation}</div>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Weight Adjusters */}
                  <details className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <summary className="text-xs font-medium text-emerald-700 cursor-pointer">
                      Configure Scoring Weights (What-If Prioritization Simulation)
                    </summary>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3 text-xs">
                      {(Object.keys(DEFAULT_WEIGHTS) as (keyof RiskWeights)[]).map((key) => (
                        <div key={key}>
                          <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                            <span className="capitalize">{key.replace('_', ' ')}</span>
                            <span className="font-mono text-slate-800">{weights[key]}</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="50"
                            step="5"
                            value={weights[key]}
                            onChange={(e) =>
                              handleRecalculateRisk({ ...weights, [key]: Number(e.target.value) })
                            }
                            className="w-full accent-emerald-600"
                          />
                        </div>
                      ))}
                    </div>
                  </details>
                </div>

                {/* Inspection Status Workflow */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="text-sm font-semibold text-slate-900">Authorized Inspection Triage</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Verification Status</label>
                      <select
                        value={newStatus}
                        onChange={(e) => setNewStatus(e.target.value)}
                        className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Reviewer Role</label>
                      <input
                        value={reviewerRole}
                        onChange={(e) => setReviewerRole(e.target.value)}
                        className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Add field verification or audit notes..."
                      className="flex-1 rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <button
                      disabled={savingStatus}
                      onClick={handleUpdateStatus}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 disabled:opacity-50"
                    >
                      {savingStatus ? 'Saving...' : 'Update Status'}
                    </button>
                  </div>
                  {statusMessage && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" /> {statusMessage}
                    </div>
                  )}

                  {/* Audit Trail */}
                  {selected.inspection_logs.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      <div className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                        Audit History
                      </div>
                      {selected.inspection_logs.map((log) => (
                        <div
                          key={log.id}
                          className="text-xs px-3 py-2 rounded bg-slate-50 border border-slate-200 flex flex-wrap justify-between gap-2"
                        >
                          <div>
                            <span className="text-emerald-700 font-medium">{log.new_status}</span> —{' '}
                            <span className="text-slate-700">{log.notes}</span>
                          </div>
                          <span className="text-slate-500 font-mono text-[11px]">
                            {log.reviewer_role} · {new Date(log.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-12 text-center text-xs text-slate-600">
              Select a detection report from the list to view imagery, risk breakdown, and inspection controls.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
