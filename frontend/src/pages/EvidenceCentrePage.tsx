import React, { useEffect, useState } from 'react';
import { FileCheck2, FileDown, ShieldAlert } from 'lucide-react';
import { api, mediaUrl } from '../api/client';
import { PermissionBadge, RiskBadge, StatusBadge } from '../components/Badges';
import { MapFocusButton } from '../components/MapFocusButton';
import type { DetectionRecord, MapFocusTarget } from '../types';
import { mapTargetFromDetection } from '../utils/mapFocus';

interface EvidenceCentrePageProps {
  initialSelectedDetection?: DetectionRecord | null;
  onViewOnMap: (target: MapFocusTarget) => void;
}

export const EvidenceCentrePage: React.FC<EvidenceCentrePageProps> = ({
  initialSelectedDetection,
  onViewOnMap,
}) => {
  const [detections, setDetections] = useState<DetectionRecord[]>([]);
  const [selected, setSelected] = useState<DetectionRecord | null>(initialSelectedDetection || null);

  useEffect(() => {
    api.getDetections().then((rows) => {
      setDetections(rows);
      if (initialSelectedDetection) {
        const match = rows.find((r) => r.id === initialSelectedDetection.id);
        setSelected(match || rows[0] || null);
      } else if (rows.length > 0 && !selected) {
        setSelected(rows[0]);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSelectedDetection]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-xs text-rose-900">
        <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <strong className="text-rose-700">Evidentiary & Legal Limitation Notice:</strong> SandShield AI evidence
          packages compile multi-temporal imagery, baseline change overlays, permission comparisons, and heuristic risk
          factors for inspection triage. They are <strong>not official legal proof</strong> of unauthorized mining and
          require field verification by authorized officials.
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 rounded-xl bg-white border border-slate-200 shadow-sm p-4 space-y-2.5 max-h-[760px] overflow-y-auto">
          <h2 className="text-sm font-semibold text-slate-900 mb-2">Evidence Packages ({detections.length})</h2>
          {detections.map((d) => (
            <div
              key={d.id}
              className={`w-full p-3 rounded-lg border transition-colors flex items-start gap-2 ${
                selected?.id === d.id
                  ? 'bg-emerald-50 border-emerald-400'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelected(d)}
                className="flex-1 min-w-0 text-left space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-emerald-700">{d.detection_code}</span>
                  <RiskBadge category={d.risk_category} score={d.risk_score} />
                </div>
                <div className="text-xs font-medium text-slate-900">{d.location_name}</div>
                <div className="text-[11px] text-slate-600">
                  {d.river_name} · {d.before_date} → {d.after_date}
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
        </div>

        <div className="xl:col-span-8">
          {selected ? (
            <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-700">
                    <FileCheck2 className="w-4 h-4" /> EVIDENCE PACKAGE · {selected.detection_code}
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900 mt-1">{selected.location_name}</h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Coordinates: {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)} · {selected.river_name},{' '}
                    {selected.district}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <MapFocusButton
                    target={mapTargetFromDetection(selected)}
                    onViewOnMap={onViewOnMap}
                  />
                  <a
                    href={api.evidencePdfUrl(selected.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <FileDown className="w-4 h-4" /> Download PDF Evidence Report
                  </a>
                </div>
              </div>

              {/* Three Visual Exhibits */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { title: `Before (${selected.before_date})`, url: selected.before_image_url },
                  { title: `After (${selected.after_date})`, url: selected.after_image_url },
                  { title: 'Change-Detection Overlay', url: selected.overlay_image_url },
                ].map((ex) => (
                  <div key={ex.title} className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                    <img src={mediaUrl(ex.url)} alt={ex.title} className="w-full h-40 object-cover" />
                    <div className="px-2.5 py-1.5 text-[11px] text-slate-700 border-t border-slate-200">
                      {ex.title}
                    </div>
                  </div>
                ))}
              </div>

              {/* Metadata & Risk Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="font-semibold text-slate-800">Analysis & Source Metadata</div>
                  <div className="text-slate-600">
                    <strong className="text-slate-700">Methodology:</strong> {selected.methodology}
                  </div>
                  <div className="text-slate-600">
                    <strong className="text-slate-700">Data Source:</strong>{' '}
                    {selected.is_demo
                      ? 'Synthetic Sentinel-2 Proxy Demonstration Imagery (10m GSD)'
                      : 'User-Uploaded Multi-Temporal Satellite Imagery'}
                  </div>
                  <div className="text-slate-600">
                    <strong className="text-slate-700">Summary:</strong> {selected.summary}
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="font-semibold text-slate-800">Boundary & Triage Summary</div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Permission Result</span>
                    <PermissionBadge status={selected.permission_status} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Inspection Status</span>
                    <StatusBadge status={selected.inspection_status} />
                  </div>
                  <div className="pt-1 border-t border-slate-200 space-y-1">
                    {selected.factor_breakdown.slice(0, 4).map((f) => (
                      <div key={f.key} className="flex justify-between text-[11px]">
                        <span className="text-slate-600">{f.label}</span>
                        <span className="font-mono text-emerald-700">
                          {f.score.toFixed(1)}/{f.max_score.toFixed(1)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
                <strong className="text-slate-800">Documented Limitations:</strong> {selected.uncertainty_notes}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-12 text-center text-xs text-slate-600">
              No evidence packages available.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
