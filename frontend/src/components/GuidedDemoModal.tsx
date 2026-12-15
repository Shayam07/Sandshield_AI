import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, X } from 'lucide-react';
import type { NavSection } from '../types';

interface GuidedDemoModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (nav: NavSection) => void;
}

const DEMO_STEPS: { title: string; nav: NavSection; description: string; actionLabel: string }[] = [
  {
    title: '1. Command Centre & Problem Context',
    nav: 'overview',
    description:
      'Review monitored Tamil Nadu demonstration river corridors, pending field verifications, risk distribution, and recent triage logs.',
    actionLabel: 'Go to Overview',
  },
  {
    title: '2. Interactive River Surveillance Map',
    nav: 'surveillance',
    description:
      'Inspect monitored river stretches, synthetic approved/expired mining zones, and flagged detection markers with layer toggles and risk filtering.',
    actionLabel: 'Open Surveillance Map',
  },
  {
    title: '3. Multi-Temporal Satellite Analysis',
    nav: 'analysis',
    description:
      'Select a preloaded demo observation pair (or upload your own Before/After images), run baseline OpenCV change detection, and inspect highlighted regions & heatmaps.',
    actionLabel: 'Run Satellite Analysis',
  },
  {
    title: '4. Mining Permission Verification & Risk Explanation',
    nav: 'zones',
    description:
      'Compare flagged coordinates against GeoJSON mining boundaries (or upload custom GeoJSON polygons) and inspect the transparent 0–100 multi-factor risk breakdown.',
    actionLabel: 'Inspect Mining Zones',
  },
  {
    title: '5. Detection Reports, Status Triage & Evidence PDF',
    nav: 'reports',
    description:
      'Open a detection dossier, inspect before/after/overlay imagery, update the inspection status in the database, and download a formatted PDF evidence brief.',
    actionLabel: 'Open Detection Reports',
  },
  {
    title: '6. Environmental Impact Indicators',
    nav: 'environmental',
    description:
      'Track remotely observed exposed sand-area trends, channel shift indicators, and bank erosion proxies over multi-month observation windows.',
    actionLabel: 'View Environmental Monitoring',
  },
  {
    title: '7. Review-Gated Alerts & Notification History',
    nav: 'alerts',
    description:
      'Draft an alert from a detection, approve it explicitly, and inspect simulated SMS/email history. Demo notifications are clearly marked as not sent.',
    actionLabel: 'Open Alerts',
  },
];

export const GuidedDemoModal: React.FC<GuidedDemoModalProps> = ({ open, onClose, onNavigate }) => {
  const [stepIdx, setStepIdx] = useState(0);
  if (!open) return null;

  const step = DEMO_STEPS[stepIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-xl bg-white border border-emerald-300 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-700">
              INNOVATHON 2026 · Guided 3–5 Min Demonstration Path
            </span>
            <h2 className="text-lg font-semibold text-slate-900 mt-0.5">{step.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            aria-label="Close demo guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-2">
            {DEMO_STEPS.map((s, idx) => (
              <button
                key={s.title}
                onClick={() => setStepIdx(idx)}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  idx === stepIdx ? 'bg-emerald-500' : idx < stepIdx ? 'bg-emerald-500' : 'bg-slate-100'
                }`}
                title={s.title}
              />
            ))}
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{step.description}</p>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
            <strong className="text-slate-800">Demonstration Notice:</strong> All preloaded Tamil Nadu river corridors,
            satellite imagery pairs, environmental indicators, alerts, and mining lease polygons are synthetic
            demonstration data designed for reproducible evaluation without external API credentials.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={stepIdx === DEMO_STEPS.length - 1}
                onClick={() => setStepIdx((i) => Math.min(DEMO_STEPS.length - 1, i + 1))}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40"
              >
                Next Step
              </button>
            </div>

            <button
              onClick={() => {
                onNavigate(step.nav);
                onClose();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
            >
              {stepIdx === DEMO_STEPS.length - 1 ? (
                <>
                  <CheckCircle2 className="w-4 h-4" /> {step.actionLabel}
                </>
              ) : (
                <>
                  {step.actionLabel} <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
