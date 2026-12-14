import React, { useState } from 'react';
import { CheckCircle2, Cpu, Database, RefreshCcw, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';

interface SettingsAboutPageProps {
  onDemoReset: () => void;
}

export const SettingsAboutPage: React.FC<SettingsAboutPageProps> = ({ onDemoReset }) => {
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const handleReset = async () => {
    setResetting(true);
    setResetMsg(null);
    try {
      const res = await api.resetDemo();
      setResetMsg(res.message);
      onDemoReset();
    } catch (err) {
      setResetMsg(err instanceof Error ? err.message : 'Failed to reset demo data.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Platform Identity */}
      <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-6 space-y-3">
        <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider">INNOVATHON 2026 Prototype</div>
        <h2 className="text-xl font-semibold text-slate-100">
          SandShield AI — Protecting River Ecosystems Through Intelligent Geospatial Surveillance
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          SandShield AI integrates multi-temporal satellite change detection, GeoJSON mining-permission verification,
          transparent multi-factor risk prioritization, and structured PDF evidence generation into a single workflow
          built for environmental protection agencies, district administrations, and authorized field inspection teams.
        </p>
      </div>

      {/* Technical Honesty Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Cpu className="w-4 h-4 text-cyan-400" /> AI & Computer Vision Implementation Status
          </div>
          <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
            <li>
              <strong className="text-emerald-300">Working Today (Baseline CV):</strong> Format & dimension validation,
              OpenCV phase-correlation alignment, illumination normalization, LAB perceptual differencing, bare-sand
              spectral proxy, cloud/glint screening, and connected-region extraction.
            </li>
            <li>
              <strong className="text-amber-300">Heuristic Risk Engine:</strong> Transparent 0–100 weighted scoring across
              6 documented factors with interactive what-if weight configuration. Not a trained ML classifier.
            </li>
            <li>
              <strong className="text-cyan-300">Planned Modular Integration:</strong> A{' '}
              <code className="font-mono text-cyan-200">PlannedDeepModelAdapter</code> interface is ready for a trained
              PyTorch Siamese U-Net or Sentinel-1 SAR coherence model once labeled ground-truth datasets are collected.
            </li>
          </ul>
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Database className="w-4 h-4 text-teal-400" /> Dataset Provenance & Limitations
          </div>
          <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
            <li>
              <strong className="text-slate-100">Imagery:</strong> Preloaded scenes are deterministic synthetic RGB
              corridors modeled on 10m Copernicus Sentinel-2 spatial characteristics. Users can upload real PNG/JPEG/TIFF
              scenes in Satellite Analysis.
            </li>
            <li>
              <strong className="text-slate-100">Mining Boundaries:</strong> Preloaded polygons are explicitly labelled
              synthetic demonstration zones—not official government mining leases. Real GeoJSON files can be uploaded
              in Mining Zones.
            </li>
            <li>
              <strong className="text-slate-100">Environmental Metrics:</strong> Displayed trends are remotely observed
              demonstration indicators rather than ground-truth ecological measurements.
            </li>
          </ul>
        </div>
      </div>

      {/* Demo Environment Controls */}
      <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <ShieldCheck className="w-4 h-4 text-cyan-400" /> Demonstration Environment Controls
          </div>
          <p className="text-xs text-slate-400">
            Reset the SQLite database and synthetic imagery back to the clean INNOVATHON 2026 starting state.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {resetMsg && (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4" /> {resetMsg}
            </span>
          )}
          <button
            disabled={resetting}
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 disabled:opacity-50"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            {resetting ? 'Resetting...' : 'Reset Demo Dataset'}
          </button>
        </div>
      </div>
    </div>
  );
};
