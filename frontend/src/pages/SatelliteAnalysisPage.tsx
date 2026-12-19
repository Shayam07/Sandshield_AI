import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileDown,
  Play,
  Satellite,
  Sliders,
  Upload,
  Globe2,
  KeyRound,
} from 'lucide-react';
import { api, mediaUrl } from '../api/client';
import { PermissionBadge, RiskBadge } from '../components/Badges';
import { MapFocusButton } from '../components/MapFocusButton';
import type {
  CompareAnalysisResponse,
  DetectionRecord,
  MapFocusTarget,
  RiverStretch,
  SatelliteObservation,
  SentinelStatus,
} from '../types';
import { isValidMapCoordinates, mapTargetFromRiverStretch } from '../utils/mapFocus';

function pickObservationPair(list: SatelliteObservation[]): [number, number] | null {
  if (list.length < 2) return null;
  const sorted = [...list].sort(
    (a, b) => a.acquisition_date.localeCompare(b.acquisition_date) || a.id - b.id
  );
  return [sorted[0].id, sorted[sorted.length - 1].id];
}

interface SatelliteAnalysisPageProps {
  demoMode: boolean;
  onOpenDetectionReport: (det: DetectionRecord) => void;
  onViewOnMap: (target: MapFocusTarget) => void;
}

export const SatelliteAnalysisPage: React.FC<SatelliteAnalysisPageProps> = ({
  demoMode,
  onOpenDetectionReport,
  onViewOnMap,
}) => {
  const [mode, setMode] = useState<'demo' | 'upload' | 'live'>(demoMode ? 'demo' : 'live');
  const [newStretchName, setNewStretchName] = useState('');
  const [newRiverName, setNewRiverName] = useState('');
  const [newDistrict, setNewDistrict] = useState('');
  const [newLat, setNewLat] = useState('11.341');
  const [newLng, setNewLng] = useState('77.717');
  const [newSizeKm, setNewSizeKm] = useState('6');
  const [showAddStretch, setShowAddStretch] = useState(false);
  const [creatingStretch, setCreatingStretch] = useState(false);
  const [stretchNote, setStretchNote] = useState<string | null>(null);

  useEffect(() => {
    if (!demoMode) setMode((m) => (m === 'demo' ? 'live' : m));
  }, [demoMode]);
  const [sentinelStatus, setSentinelStatus] = useState<SentinelStatus | null>(null);
  const [liveBeforeFrom, setLiveBeforeFrom] = useState('2026-01-01');
  const [liveBeforeTo, setLiveBeforeTo] = useState('2026-01-31');
  const [liveAfterFrom, setLiveAfterFrom] = useState('2026-03-01');
  const [liveAfterTo, setLiveAfterTo] = useState('2026-03-31');
  const [liveSizeKm, setLiveSizeKm] = useState('6');
  const [liveMaxCloud, setLiveMaxCloud] = useState('40');
  const [fetching, setFetching] = useState(false);
  const [fetchNote, setFetchNote] = useState<string | null>(null);
  const [stretches, setStretches] = useState<RiverStretch[]>([]);
  const [observations, setObservations] = useState<SatelliteObservation[]>([]);
  const [selectedStretchId, setSelectedStretchId] = useState<number | ''>('');
  const [beforeObsId, setBeforeObsId] = useState<number | ''>('');
  const [afterObsId, setAfterObsId] = useState<number | ''>('');

  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [beforePreview, setBeforePreview] = useState<string>('');
  const [afterPreview, setAfterPreview] = useState<string>('');
  const beforePreviewRef = useRef<string>('');
  const afterPreviewRef = useRef<string>('');

  const [locationName, setLocationName] = useState('Custom River Verification Site');
  const [riverName, setRiverName] = useState('Kaveri River');
  const [latitude, setLatitude] = useState('11.341');
  const [longitude, setLongitude] = useState('77.717');
  const [gsdMeters, setGsdMeters] = useState('10');
  const [sensitivity, setSensitivity] = useState('0.55');
  const [saveToDb, setSaveToDb] = useState(true);

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareAnalysisResponse | null>(null);

  useEffect(() => {
    return () => {
      if (beforePreviewRef.current) URL.revokeObjectURL(beforePreviewRef.current);
      if (afterPreviewRef.current) URL.revokeObjectURL(afterPreviewRef.current);
    };
  }, []);

  useEffect(() => {
    api.getSentinelStatus().then(setSentinelStatus).catch(() => setSentinelStatus(null));
    Promise.all([api.getRivers(), api.getObservations()]).then(([rv, obs]) => {
      setStretches(rv);
      setObservations(obs);
      if (rv.length > 0) {
        setSelectedStretchId(rv[0].id);
        const pair = pickObservationPair(obs.filter((o) => o.river_stretch_id === rv[0].id));
        if (pair) {
          setBeforeObsId(pair[0]);
          setAfterObsId(pair[1]);
        }
      }
    });
  }, []);

  const stretchObservations = observations.filter((o) => o.river_stretch_id === selectedStretchId);
  const selectedStretch = stretches.find((s) => s.id === selectedStretchId);
  const siteLatitude = Number(latitude);
  const siteLongitude = Number(longitude);
  const siteMapTarget: MapFocusTarget | null =
    latitude.trim() !== '' &&
    longitude.trim() !== '' &&
    isValidMapCoordinates(siteLatitude, siteLongitude)
      ? {
          key: 'analysis-site',
          source: 'custom',
          sourceId: null,
          latitude: siteLatitude,
          longitude: siteLongitude,
          label: 'Analysis site',
          location: locationName.trim() || 'Analysis site',
          district: '',
          river: riverName.trim() || null,
          landmark: null,
          zoom: 14,
        }
      : null;

  const handleSelectStretch = (id: number) => {
    setSelectedStretchId(id);
    const stretch = stretches.find((s) => s.id === id);
    if (stretch) {
      setRiverName(stretch.river_name);
      setLatitude(String(stretch.center_lat));
      setLongitude(String(stretch.center_lng));
    }
    const pair = pickObservationPair(observations.filter((o) => o.river_stretch_id === id));
    if (pair) {
      setBeforeObsId(pair[0]);
      setAfterObsId(pair[1]);
    }
  };

  const handleCreateStretch = async () => {
    setError(null);
    setStretchNote(null);
    const name = newStretchName.trim();
    const river = newRiverName.trim();
    const district = newDistrict.trim();
    const lat = Number(newLat);
    const lng = Number(newLng);
    if (!name || !river || !district) {
      setError('Enter a stretch name, river name and district.');
      return;
    }
    if (!isValidMapCoordinates(lat, lng)) {
      setError('Enter valid latitude and longitude values.');
      return;
    }
    setCreatingStretch(true);
    try {
      const created = await api.createRiver({
        name,
        river_name: river,
        district,
        center_lat: lat,
        center_lng: lng,
        size_km: Number(newSizeKm) || 6,
      });
      const rv = await api.getRivers();
      setStretches(rv);
      setSelectedStretchId(created.id);
      setRiverName(created.river_name);
      setLatitude(String(created.center_lat));
      setLongitude(String(created.center_lng));
      setNewStretchName('');
      setShowAddStretch(false);
      setStretchNote(`Added stretch ${created.code} (${created.river_name} — ${created.district}). Fetch a Sentinel-2 pair next.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add the river stretch.');
    } finally {
      setCreatingStretch(false);
    }
  };

  const handleFetchSentinelPair = async () => {
    setError(null);
    setFetchNote(null);
    if (!selectedStretchId) {
      setError('Select a river stretch before fetching Sentinel-2 observations.');
      return;
    }
    setFetching(true);
    try {
      const res = await api.acquireSentinelPair({
        river_stretch_id: Number(selectedStretchId),
        before_from: liveBeforeFrom,
        before_to: liveBeforeTo,
        after_from: liveAfterFrom,
        after_to: liveAfterTo,
        size_km: Number(liveSizeKm),
        max_cloud_pct: Number(liveMaxCloud),
      });
      const refreshed = await api.getObservations();
      setObservations(refreshed);
      const [t1, t2] = res.observations;
      setBeforeObsId(t1.id);
      setAfterObsId(t2.id);
      setFetchNote(
        `Fetched Sentinel-2 scenes for ${t1.acquisition_date} (${t1.cloud_cover_pct}% cloud) and ` +
          `${t2.acquisition_date} (${t2.cloud_cover_pct}% cloud). Run the change analysis next.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sentinel-2 acquisition failed.');
    } finally {
      setFetching(false);
    }
  };

  const handleFileChange = (kind: 'before' | 'after', file: File | null) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (kind === 'before') {
      if (beforePreviewRef.current) URL.revokeObjectURL(beforePreviewRef.current);
      beforePreviewRef.current = url;
      setBeforeFile(file);
      setBeforePreview(url);
    } else {
      if (afterPreviewRef.current) URL.revokeObjectURL(afterPreviewRef.current);
      afterPreviewRef.current = url;
      setAfterFile(file);
      setAfterPreview(url);
    }
  };

  const selectedBeforeObs = observations.find((o) => o.id === beforeObsId);
  const selectedAfterObs = observations.find((o) => o.id === afterObsId);

  const handleRunAnalysis = async () => {
    setError(null);
    setRunning(true);
    try {
      const fd = new FormData();
      if (mode === 'upload') {
        if (!beforeFile || !afterFile) {
          throw new Error('Please upload both an earlier (Before) and a recent (After) satellite image.');
        }
        fd.append('before_image', beforeFile);
        fd.append('after_image', afterFile);
        fd.append('location_name', locationName);
        fd.append('river_name', riverName);
        fd.append('latitude', latitude);
        fd.append('longitude', longitude);
      } else {
        if (!beforeObsId || !afterObsId) {
          throw new Error('Please select both earlier and recent observations.');
        }
        fd.append('before_obs_id', String(beforeObsId));
        fd.append('after_obs_id', String(afterObsId));
        if (selectedStretchId) {
          fd.append('river_stretch_id', String(selectedStretchId));
        }
        const st = stretches.find((s) => s.id === selectedStretchId);
        if (st) {
          fd.append('latitude', String(st.center_lat));
          fd.append('longitude', String(st.center_lng));
        }
      }
      fd.append('gsd_meters', gsdMeters);
      fd.append('sensitivity', sensitivity);
      fd.append('save_as_detection', String(saveToDb));

      const res = await api.compareAnalysis(fd);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Change analysis failed.');
    } finally {
      setRunning(false);
    }
  };

  const downloadJsonSummary = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sandshield_analysis_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Mode Selector + Pipeline Notice */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {demoMode && (
            <button
              onClick={() => setMode('demo')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                mode === 'demo'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Satellite className="w-4 h-4" /> Preloaded Demo Observations
            </button>
          )}
          <button
            onClick={() => setMode('live')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              mode === 'live'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Globe2 className="w-4 h-4" /> Live Sentinel-2
          </button>
          <button
            onClick={() => setMode('upload')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              mode === 'upload'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Upload className="w-4 h-4" /> Upload Custom Satellite Pair
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span>
            Active Engine: <span className="text-emerald-700 font-medium">Baseline OpenCV Multi-Temporal Differencing</span>
          </span>
          <span
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border bg-emerald-50 border-emerald-200 text-emerald-700"
            title={sentinelStatus?.provider}
          >
            <KeyRound className="w-3.5 h-3.5" />
            {sentinelStatus?.configured
              ? 'Copernicus keys connected'
              : 'Live Sentinel-2 active — no key needed'}
          </span>
        </div>
      </div>

      {/* Input Configuration Card */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-xl bg-white border border-slate-200 shadow-sm p-5 space-y-4">
          {mode === 'demo' ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">River Stretch (DEMO)</label>
                  <select
                    value={selectedStretchId}
                    onChange={(e) => handleSelectStretch(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    {stretches.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.river_name} — {s.district}
                      </option>
                    ))}
                  </select>
                  <div className="mt-1.5">
                    <MapFocusButton
                      target={selectedStretch ? mapTargetFromRiverStretch(selectedStretch) : null}
                      onViewOnMap={onViewOnMap}
                      label="Locate corridor"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Earlier Observation (T1)</label>
                  <select
                    value={beforeObsId}
                    onChange={(e) => setBeforeObsId(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    {stretchObservations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.acquisition_date} ({o.obs_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Recent Observation (T2)</label>
                  <select
                    value={afterObsId}
                    onChange={(e) => setAfterObsId(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    {stretchObservations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.acquisition_date} ({o.obs_code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                  <div className="px-3 py-2 text-xs font-medium text-slate-700 border-b border-slate-200 flex justify-between">
                    <span>Earlier Image (T1)</span>
                    <span className="font-mono text-emerald-700">{selectedBeforeObs?.acquisition_date}</span>
                  </div>
                  {selectedBeforeObs ? (
                    <img
                      src={mediaUrl(selectedBeforeObs.image_url)}
                      alt="Before satellite scene"
                      className="w-full h-52 object-cover"
                    />
                  ) : (
                    <div className="h-52 flex items-center justify-center text-xs text-slate-500">No selection</div>
                  )}
                </div>

                <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                  <div className="px-3 py-2 text-xs font-medium text-slate-700 border-b border-slate-200 flex justify-between">
                    <span>Recent Image (T2)</span>
                    <span className="font-mono text-emerald-700">{selectedAfterObs?.acquisition_date}</span>
                  </div>
                  {selectedAfterObs ? (
                    <img
                      src={mediaUrl(selectedAfterObs.image_url)}
                      alt="After satellite scene"
                      className="w-full h-52 object-cover"
                    />
                  ) : (
                    <div className="h-52 flex items-center justify-center text-xs text-slate-500">No selection</div>
                  )}
                </div>
              </div>
            </>
          ) : mode === 'live' ? (
            <>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600">
                {sentinelStatus?.configured ? (
                  <span>
                    Connected to <span className="text-emerald-700">{sentinelStatus.provider}</span>. The backend
                    downloads a real true-colour scene for each date window and stores both as observations.
                  </span>
                ) : (
                  <span>
                    Live mode uses the open <span className="text-emerald-700">Copernicus Sentinel-2 L2A</span> data
                    on AWS. No API key is needed. The backend reads the real scene bands for each date window and
                    stores both images as observations. An optional Copernicus Data Space key lets the provider
                    render the image on its own server.{' '}
                    {sentinelStatus?.setup_url && (
                      <a
                        href={sentinelStatus.setup_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-700 underline"
                      >
                        Get an optional key
                      </a>
                    )}
                  </span>
                )}
              </div>

              {stretches.length === 0 && !showAddStretch && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                  <span>No river stretches exist yet. Add one to fetch live Sentinel-2 scenes.</span>
                  <button
                    onClick={() => setShowAddStretch(true)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Add river stretch
                  </button>
                </div>
              )}

              {stretches.length > 0 && !showAddStretch && (
                <button
                  onClick={() => setShowAddStretch(true)}
                  className="text-xs text-emerald-700 hover:text-emerald-800 font-medium"
                >
                  + Add another river stretch
                </button>
              )}

              {showAddStretch && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-3">
                  <div className="text-xs font-semibold text-slate-800">Add a live river stretch</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <input
                      value={newStretchName}
                      onChange={(e) => setNewStretchName(e.target.value)}
                      placeholder="Stretch name"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <input
                      value={newRiverName}
                      onChange={(e) => setNewRiverName(e.target.value)}
                      placeholder="River name"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <input
                      value={newDistrict}
                      onChange={(e) => setNewDistrict(e.target.value)}
                      placeholder="District"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <input
                      value={newLat}
                      onChange={(e) => setNewLat(e.target.value)}
                      placeholder="Latitude"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                    />
                    <input
                      value={newLng}
                      onChange={(e) => setNewLng(e.target.value)}
                      placeholder="Longitude"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                    />
                    <input
                      value={newSizeKm}
                      onChange={(e) => setNewSizeKm(e.target.value)}
                      placeholder="Width (km)"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCreateStretch}
                      disabled={creatingStretch}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {creatingStretch ? 'Saving...' : 'Save stretch'}
                    </button>
                    <button
                      onClick={() => setShowAddStretch(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {stretchNote && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800">
                  {stretchNote}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">River Stretch</label>
                  <select
                    value={selectedStretchId}
                    onChange={(e) => handleSelectStretch(Number(e.target.value))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    {stretches.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.river_name} — {s.district}
                      </option>
                    ))}
                  </select>
                  <div className="mt-1.5">
                    <MapFocusButton
                      target={selectedStretch ? mapTargetFromRiverStretch(selectedStretch) : null}
                      onViewOnMap={onViewOnMap}
                      label="Locate corridor"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Scene width (km)</label>
                    <input
                      value={liveSizeKm}
                      onChange={(e) => setLiveSizeKm(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Max cloud (%)</label>
                    <input
                      value={liveMaxCloud}
                      onChange={(e) => setLiveMaxCloud(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { title: 'Earlier window (T1)', from: liveBeforeFrom, to: liveBeforeTo, setFrom: setLiveBeforeFrom, setTo: setLiveBeforeTo },
                  { title: 'Recent window (T2)', from: liveAfterFrom, to: liveAfterTo, setFrom: setLiveAfterFrom, setTo: setLiveAfterTo },
                ].map((w) => (
                  <div key={w.title} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-medium text-slate-800">{w.title}</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={w.from}
                        onChange={(e) => w.setFrom(e.target.value)}
                        className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="date"
                        value={w.to}
                        onChange={(e) => w.setTo(e.target.value)}
                        className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={handleFetchSentinelPair}
                disabled={fetching || !sentinelStatus}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-semibold transition-colors disabled:opacity-40"
              >
                <Globe2 className="w-4 h-4" />
                {fetching ? 'Downloading Sentinel-2 scenes...' : 'Fetch Sentinel-2 Pair'}
              </button>

              {fetchNote && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800">
                  {fetchNote}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: 'Earlier observation', obs: selectedBeforeObs },
                  { label: 'Recent observation', obs: selectedAfterObs },
                ].map((p) => (
                  <div key={p.label} className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                    <div className="px-3 py-2 text-xs font-medium text-slate-700 border-b border-slate-200 flex justify-between">
                      <span>{p.label}</span>
                      <span className="font-mono text-emerald-700">{p.obs?.acquisition_date || 'none'}</span>
                    </div>
                    {p.obs ? (
                      <img src={mediaUrl(p.obs.image_url)} alt={p.label} className="w-full h-52 object-cover" />
                    ) : (
                      <div className="h-52 flex items-center justify-center text-xs text-slate-500">
                        Fetch a Sentinel-2 pair to fill this panel
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-dashed border-slate-300 space-y-2.5">
                  <div className="text-xs font-medium text-slate-800">1. Earlier Satellite Image (PNG/JPG/TIFF)</div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/tiff"
                    onChange={(e) => handleFileChange('before', e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-emerald-700 hover:file:bg-slate-200"
                  />
                  {beforePreview && (
                    <img src={beforePreview} alt="Uploaded before preview" className="w-full h-44 object-cover rounded" />
                  )}
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-dashed border-slate-300 space-y-2.5">
                  <div className="text-xs font-medium text-slate-800">2. Recent Satellite Image (PNG/JPG/TIFF)</div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/tiff"
                    onChange={(e) => handleFileChange('after', e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-emerald-700 hover:file:bg-slate-200"
                  />
                  {afterPreview && (
                    <img src={afterPreview} alt="Uploaded after preview" className="w-full h-44 object-cover rounded" />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-600 mb-1">Site Name</label>
                  <input
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Latitude</label>
                  <input
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Longitude</label>
                  <input
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <MapFocusButton
                  target={siteMapTarget}
                  onViewOnMap={onViewOnMap}
                  label="Locate site"
                />
              </div>
            </>
          )}
        </div>

        {/* Parameters & Run Card */}
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Sliders className="w-4 h-4 text-emerald-700" /> Pipeline Parameters
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600">Detection Sensitivity</span>
                <span className="font-mono text-emerald-700">{Number(sensitivity).toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.20"
                max="0.85"
                step="0.05"
                value={sensitivity}
                onChange={(e) => setSensitivity(e.target.value)}
                className="w-full accent-emerald-600"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Conservative (fewer false alarms)</span>
                <span>High sensitivity</span>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-600 mb-1">Pixel Ground Resolution (GSD meters)</label>
              <input
                type="number"
                min="1"
                max="50"
                value={gsdMeters}
                onChange={(e) => setGsdMeters(e.target.value)}
                className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToDb}
                onChange={(e) => setSaveToDb(e.target.checked)}
                className="rounded border-slate-600 bg-white text-emerald-600"
              />
              Persist result as a Detection Report in database
            </label>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
              <div className="font-semibold text-slate-700">Pipeline Stages Executed:</div>
              <div>1. Format, dimension & corruption checks</div>
              <div>2. Phase-correlation registration & warp alignment</div>
              <div>3. Cloud/glint screening & illumination normalization</div>
              <div>4. LAB delta + bare-sand index + contour clustering</div>
              <div>5. GeoJSON permission check & weighted risk scoring</div>
            </div>
          </div>

          <button
            disabled={running}
            onClick={handleRunAnalysis}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            {running ? 'Running Change Detection...' : 'Run Change Analysis'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-3 text-sm text-rose-800">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Results View */}
      {result && (
        <div className="space-y-6">
          {/* Validation & Summary Banner */}
          <div className="rounded-xl bg-white border border-emerald-200 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 mb-1">
                  <CheckCircle2 className="w-4 h-4" /> Analysis Complete ({result.is_baseline_model ? 'Baseline CV Engine' : 'Model'})
                </div>
                <h2 className="text-base font-semibold text-slate-900">{result.methodology}</h2>
                <p className="text-xs text-slate-700 mt-1">{result.summary}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <RiskBadge
                  category={result.risk_assessment.risk_category}
                  score={result.risk_assessment.risk_score}
                />
                <button
                  onClick={downloadJsonSummary}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-800 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> JSON Result
                </button>
                {result.saved_detection && (
                  <>
                    <button
                      onClick={() => onOpenDetectionReport(result.saved_detection!)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Open Report {result.saved_detection.detection_code}
                    </button>
                    <a
                      href={api.evidencePdfUrl(result.saved_detection.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-800 inline-flex items-center gap-1.5"
                    >
                      <FileDown className="w-3.5 h-3.5" /> PDF
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* Key Metrics Row */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-600">Flagged Area</div>
                <div className="font-mono text-base font-bold text-slate-900 mt-0.5">
                  {(result.metrics.estimated_area_m2 / 10000).toFixed(2)} ha
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-600">Scene Changed</div>
                <div className="font-mono text-base font-bold text-emerald-700 mt-0.5">
                  {result.metrics.change_ratio_pct.toFixed(2)}%
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-600">Sand Index Shift</div>
                <div className="font-mono text-base font-bold text-amber-700 mt-0.5">
                  {result.metrics.exposed_sand_delta_pct >= 0 ? '+' : ''}
                  {result.metrics.exposed_sand_delta_pct.toFixed(2)}%
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-600">Alignment Shift</div>
                <div className="font-mono text-base font-bold text-slate-900 mt-0.5">
                  ({result.validation.alignment_shift_px[0]}, {result.validation.alignment_shift_px[1]}) px
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-600">SNR Confidence</div>
                <div className="font-mono text-base font-bold text-emerald-700 mt-0.5">
                  {result.metrics.statistical_confidence.toFixed(1)} / 100
                </div>
              </div>
            </div>

            {result.validation.warnings.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                {result.validation.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}
          </div>

          {/* 4-Panel Imagery Inspection */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              { title: 'Earlier Observation (Before)', url: result.images.before_url },
              { title: 'Aligned Recent Observation (After)', url: result.images.after_url },
              { title: 'Highlighted Suspicious Regions', url: result.images.overlay_url },
              { title: 'Multi-Cue Difference Heatmap', url: result.images.heatmap_url },
            ].map((panel) => (
              <div key={panel.title} className="rounded-xl overflow-hidden bg-white border border-slate-200">
                <div className="px-3 py-2 text-xs font-medium text-slate-800 border-b border-slate-200">
                  {panel.title}
                </div>
                <img src={mediaUrl(panel.url)} alt={panel.title} className="w-full h-56 object-cover bg-slate-50" />
              </div>
            ))}
          </div>

          {/* Regions + Risk + Permission */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Detected Change Regions ({result.regions.length})</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-2 pr-2">Region</th>
                      <th className="py-2 pr-2">Est. Area</th>
                      <th className="py-2 pr-2">Sand Δ</th>
                      <th className="py-2">Heuristic Cue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {result.regions.map((r) => (
                      <tr key={r.region_id}>
                        <td className="py-2 pr-2 font-mono text-emerald-700">{r.region_id}</td>
                        <td className="py-2 pr-2 font-mono">{(r.area_m2 / 10000).toFixed(2)} ha</td>
                        <td className="py-2 pr-2 font-mono">{r.sand_index_delta.toFixed(3)}</td>
                        <td className="py-2 text-slate-700">{r.label_hint}</td>
                      </tr>
                    ))}
                    {result.regions.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-slate-600">
                          No contiguous regions exceeded threshold.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Risk & Permission Explanation</h3>
                <PermissionBadge status={result.permission_verification.status} />
              </div>
              <p className="text-xs text-slate-700">{result.permission_verification.overlap_assessment}</p>
              <div className="space-y-2 pt-2">
                {result.risk_assessment.factors.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-700">{f.label}</span>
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
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
