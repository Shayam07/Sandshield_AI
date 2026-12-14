import React, { useEffect, useState } from 'react';
import { CheckCircle2, Crosshair, Download, ShieldAlert, Upload } from 'lucide-react';
import { api } from '../api/client';
import { PermissionBadge } from '../components/Badges';
import { SurveillanceMap } from '../components/SurveillanceMap';
import type { DetectionRecord, MiningZone, MiningZoneCheckResponse, RiverStretch } from '../types';

export const MiningZonesPage: React.FC = () => {
  const [zones, setZones] = useState<MiningZone[]>([]);
  const [stretches, setStretches] = useState<RiverStretch[]>([]);
  const [detections, setDetections] = useState<DetectionRecord[]>([]);

  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const [lat, setLat] = useState('25.579');
  const [lng, setLng] = useState('84.795');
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
            name: 'Koelwar Sample Uploaded Demo Zone',
            river_name: 'Son River',
            district: 'Bhojpur',
            permit_status: 'approved_demo',
            valid_from: '2026-01-01',
            valid_until: '2027-12-31',
            max_depth_m: 2.5,
          },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [84.790, 25.574],
                [84.802, 25.574],
                [84.802, 25.584],
                [84.790, 25.584],
                [84.790, 25.574],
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
      <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3 text-xs text-amber-200">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-amber-300">Permission Boundary Scope Notice:</strong> Preloaded mining boundaries are
          explicitly labelled synthetic demonstration polygons. A detection falling outside an uploaded polygon does{' '}
          <strong>not</strong> conclusively establish illegal mining—local permits or unuploaded records may apply.
        </div>
      </div>

      {/* Upload + Point-in-Polygon Verification */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Upload Approved Mining Zones (GeoJSON)</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Import Polygon or MultiPolygon GeoJSON features to overlay and verify detections.
              </p>
            </div>
            <button
              onClick={downloadSampleGeojson}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-300 inline-flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> Sample GeoJSON
            </button>
          </div>

          <label className="flex flex-col items-center justify-center p-6 rounded-xl bg-[#060d18] border border-dashed border-slate-700 hover:border-cyan-500/50 cursor-pointer transition-colors">
            <Upload className="w-6 h-6 text-cyan-400 mb-2" />
            <span className="text-xs font-medium text-slate-200">
              {uploading ? 'Validating & Importing GeoJSON...' : 'Click to select .geojson or .json boundary file'}
            </span>
            <span className="text-[11px] text-slate-500 mt-1">Validates Polygon/MultiPolygon topology via Shapely</span>
            <input
              type="file"
              accept=".geojson,.json,application/geo+json,application/json"
              onChange={(e) => handleUploadGeojson(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          {uploadMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> {uploadMsg}
            </div>
          )}
          {uploadErr && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              {uploadErr}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Spatial Point-in-Polygon & Buffer Check</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Test any detection coordinate and buffer radius against currently loaded boundary polygons.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Latitude</label>
              <input
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Longitude</label>
              <input
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="w-full rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Buffer (m)</label>
              <input
                value={radiusM}
                onChange={(e) => setRadiusM(e.target.value)}
                className="w-full rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">River Scope</label>
              <input
                value={riverFilter}
                onChange={(e) => setRiverFilter(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs text-slate-100"
              />
            </div>
          </div>

          <button
            disabled={checking}
            onClick={handleCheckPoint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold"
          >
            <Crosshair className="w-4 h-4" />
            {checking ? 'Evaluating Spatial Overlap...' : 'Run Boundary Verification'}
          </button>

          {checkResult && (
            <div className="p-3.5 rounded-lg bg-[#060d18] border border-slate-800 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <PermissionBadge status={checkResult.status} />
                {checkResult.matched_zone_code && (
                  <span className="font-mono text-cyan-300">
                    Nearest/Matched: {checkResult.matched_zone_code}
                    {checkResult.distance_to_nearest_zone_m !== null &&
                      ` (${checkResult.distance_to_nearest_zone_m} m)`}
                  </span>
                )}
              </div>
              <p className="text-slate-300 leading-relaxed">{checkResult.overlap_assessment}</p>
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

        <div className="xl:col-span-2 rounded-xl bg-[#0b1526] border border-slate-800 p-4 space-y-3 max-h-[420px] overflow-y-auto">
          <h3 className="text-sm font-semibold text-slate-100">Loaded Permission Boundaries ({zones.length})</h3>
          <div className="space-y-2.5">
            {zones.map((z) => (
              <div key={z.id} className="p-3 rounded-lg bg-[#060d18] border border-slate-800 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-cyan-300">{z.zone_code}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px]">
                    {z.permit_status}
                  </span>
                </div>
                <div className="font-medium text-slate-100">{z.name}</div>
                <div className="text-slate-400">
                  {z.river_name} · {z.district} · {z.area_ha} ha
                </div>
                <div className="text-[11px] text-slate-500">{z.source_note}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
