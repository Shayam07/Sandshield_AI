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
      <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-600 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search river, district, location, or ID..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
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
            className="rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
            title="Filter observations after date"
          />
        </div>

        {/* Layer Controls */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
            <Layers className="w-3.5 h-3.5 text-emerald-700" /> Layers:
          </span>
          {[
            { label: 'Stretches', state: showStretches, set: setShowStretches },
            { label: 'Corridors', state: showCorridors, set: setShowCorridors },
            { label: 'Mining Zones', state: showZones, set: setShowZones },
            { label: 'Detections', state: showDetections, set: setShowDetections },
          ].map((layer) => (
            <label key={layer.label} className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={layer.state}
                onChange={(e) => layer.set(e.target.checked)}
                className="rounded border-slate-600 bg-white text-emerald-600 focus:ring-0"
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
                className="text-left p-3 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 transition-colors"
              >
                <div className="text-[11px] font-mono text-emerald-700">{s.code}</div>
                <div className="text-xs font-semibold text-slate-900 truncate">{s.river_name}</div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {s.district} · {s.length_km} km
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Detail Side Panel */}
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 flex flex-col justify-between space-y-4">
          {selected ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-emerald-700">{selected.detection_code}</div>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5">{selected.location_name}</h3>
                    <p className="text-xs text-slate-600">
                      {selected.river_name} · {selected.district}
                    </p>
                  </div>
                  <RiskBadge category={selected.risk_category} score={selected.risk_score} />
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-slate-600">Coordinates</div>
                    <div className="font-mono text-slate-900 mt-0.5">
                      {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-slate-600">Last Observation</div>
                    <div className="font-mono text-slate-900 mt-0.5">{selected.after_date}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-slate-600">Est. Change Area</div>
                    <div className="font-mono text-slate-900 mt-0.5">
                      {(selected.change_area_m2 / 10000).toFixed(2)} ha
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-slate-600">Evidence Status</div>
                    <div className="text-emerald-700 font-medium mt-0.5">Before/After + Overlay Ready</div>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Inspection Status</span>
                    <StatusBadge status={selected.inspection_status} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 shrink-0">Permission Check</span>
                    <PermissionBadge status={selected.permission_status} />
                  </div>
                </div>

                <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                  <img
                    src={mediaUrl(selected.overlay_image_url)}
                    alt="Detected change overlay"
                    className="w-full h-40 object-cover"
                  />
                  <div className="px-3 py-1.5 text-[11px] text-slate-600 border-t border-slate-200">
                    Baseline CV Change Overlay ({selected.before_date} → {selected.after_date})
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">{selected.summary}</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200">
                <button
                  onClick={() => onSelectDetectionForReport(selected)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                >
                  <Eye className="w-4 h-4" /> Open Full Detection Dossier
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onNavigate('analysis')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Re-Analyze
                  </button>
                  <a
                    href={api.evidencePdfUrl(selected.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium"
                  >
                    <FileDown className="w-3.5 h-3.5" /> PDF Report
                  </a>
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-600 text-center py-12">
              Select any marker on the map to inspect site telemetry and evidence.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
