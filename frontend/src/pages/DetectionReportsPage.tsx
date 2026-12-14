import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { api, mediaUrl } from '../api/client';
import { PermissionBadge, RiskBadge, StatusBadge } from '../components/Badges';
import type { DetectionRecord, RiskAssessment, RiskWeights } from '../types';

interface DetectionReportsPageProps {
  initialSelectedDetection?: DetectionRecord | null;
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

export const DetectionReportsPage: React.FC<DetectionReportsPageProps> = ({ initialSelectedDetection }) => {
  const [detections, setDetections] = useState<DetectionRecord[]>([]);
  const [selected, setSelected] = useState<DetectionRecord | null>(initialSelectedDetection || null);
  const [loading, setLoading] = useState(true);

  const [riskFilter, setRiskFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [newStatus, setNewStatus] = useState('');
  const [reviewerRole, setReviewerRole] = useState('District Environmental Inspector');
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
      <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search report ID, river, district, or site..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#060d18] border border-slate-700 text-xs text-slate-100"
          />
        </div>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs text-slate-100"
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
          className="rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs text-slate-100"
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
        <div className="xl:col-span-5 rounded-xl bg-[#0b1526] border border-slate-800 p-3 space-y-2 max-h-[820px] overflow-y-auto">
          <div className="px-2 py-1 text-xs font-semibold text-slate-400">
            Detection Reports ({loading ? '...' : detections.length})
          </div>
          {detections.map((d) => (
            <button
              key={d.id}
              onClick={() => handleSelectRow(d)}
              className={`w-full text-left p-3.5 rounded-lg border transition-colors space-y-2 ${
                selected?.id === d.id
                  ? 'bg-cyan-500/10 border-cyan-500/45'
                  : 'bg-[#07101f] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-cyan-300">{d.detection_code}</span>
                <RiskBadge category={d.risk_category} score={d.risk_score} />
              </div>
              <div className="text-sm font-medium text-slate-100">{d.location_name}</div>
              <div className="text-xs text-slate-400">
                {d.river_name} · {d.district} · {d.before_date} → {d.after_date}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={d.inspection_status} />
                <PermissionBadge status={d.permission_status} />
              </div>
            </button>
          ))}
          {!loading && detections.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-400">No reports match your filters.</div>
          )}
        </div>

        {/* Right Dossier */}
        <div className="xl:col-span-7 space-y-5">
          {selected ? (
            <>
              <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-cyan-400">
                      {selected.detection_code} {selected.is_demo ? '· DEMO RECORD' : ''}
                    </div>
                    <h2 className="text-lg font-semibold text-slate-100 mt-0.5">{selected.location_name}</h2>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {selected.river_name} · {selected.district} · Coordinates:{' '}
                      <span className="font-mono text-slate-200">
                        {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <RiskBadge category={activeCategory} score={activeScore} />
                    <a
                      href={api.evidencePdfUrl(selected.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold"
                    >
                      <FileDown className="w-3.5 h-3.5" /> Download PDF
                    </a>
                  </div>
                </div>

                {/* Human Verification Warning */}
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200">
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
                    <div key={img.label} className="rounded-lg overflow-hidden border border-slate-800 bg-[#060d18]">
                      <img src={mediaUrl(img.url)} alt={img.label} className="w-full h-36 object-cover" />
                      <div className="px-2.5 py-1.5 text-[11px] text-slate-300 border-t border-slate-800">
                        {img.label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Explainable Risk Factors + Interactive Weights */}
                <div className="pt-2 border-t border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
                      Explainable Risk Factor Breakdown
                    </div>
                    {simulatedRisk && (
                      <button
                        onClick={() => {
                          setWeights(DEFAULT_WEIGHTS);
                          setSimulatedRisk(null);
                        }}
                        className="text-xs text-cyan-400 hover:underline"
                      >
                        Reset Default Weights
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {activeFactors.map((f) => (
                      <div key={f.key} className="p-2.5 rounded-lg bg-[#07101f] border border-slate-800/80 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-200">{f.label}</span>
                          <span className="font-mono text-cyan-300">
                            {f.score.toFixed(1)} / {f.max_score.toFixed(1)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-teal-400 rounded-full"
                            style={{ width: `${Math.min(100, (f.score / Math.max(1, f.max_score)) * 100)}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-400">{f.explanation}</div>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Weight Adjusters */}
                  <details className="rounded-lg bg-[#060d18] border border-slate-800 p-3">
                    <summary className="text-xs font-medium text-cyan-300 cursor-pointer">
                      Configure Scoring Weights (What-If Prioritization Simulation)
                    </summary>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3 text-xs">
                      {(Object.keys(DEFAULT_WEIGHTS) as (keyof RiskWeights)[]).map((key) => (
                        <div key={key}>
                          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                            <span className="capitalize">{key.replace('_', ' ')}</span>
                            <span className="font-mono text-slate-200">{weights[key]}</span>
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
                            className="w-full accent-cyan-400"
                          />
                        </div>
                      ))}
                    </div>
                  </details>
                </div>

                {/* Inspection Status Workflow */}
                <div className="pt-3 border-t border-slate-800 space-y-3">
                  <div className="text-sm font-semibold text-slate-100">Authorized Inspection Triage</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Verification Status</label>
                      <select
                        value={newStatus}
                        onChange={(e) => setNewStatus(e.target.value)}
                        className="w-full rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Reviewer Role</label>
                      <input
                        value={reviewerRole}
                        onChange={(e) => setReviewerRole(e.target.value)}
                        className="w-full rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Add field verification or audit notes..."
                      className="flex-1 rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs text-slate-100"
                    />
                    <button
                      disabled={savingStatus}
                      onClick={handleUpdateStatus}
                      className="px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-semibold shrink-0 disabled:opacity-50"
                    >
                      {savingStatus ? 'Saving...' : 'Update Status'}
                    </button>
                  </div>
                  {statusMessage && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" /> {statusMessage}
                    </div>
                  )}

                  {/* Audit Trail */}
                  {selected.inspection_logs.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Audit History
                      </div>
                      {selected.inspection_logs.map((log) => (
                        <div
                          key={log.id}
                          className="text-xs px-3 py-2 rounded bg-[#07101f] border border-slate-800/70 flex flex-wrap justify-between gap-2"
                        >
                          <div>
                            <span className="text-cyan-300 font-medium">{log.new_status}</span> —{' '}
                            <span className="text-slate-300">{log.notes}</span>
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
            <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-12 text-center text-xs text-slate-400">
              Select a detection report from the list to view imagery, risk breakdown, and inspection controls.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
