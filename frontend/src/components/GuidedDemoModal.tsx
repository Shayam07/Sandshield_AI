import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Check, X } from 'lucide-react';
import type { NavSection } from '../types';

interface GuidedDemoModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (nav: NavSection) => void;
}

interface DemoStep {
  title: string;
  nav: NavSection | null;
  description: string;
  howTo: string[];
  actionLabel?: string;
}

const DEMO_STEPS: DemoStep[] = [
  {
    title: 'Welcome: How to Use SandShield AI',
    nav: null,
    description:
      'SandShield AI helps you find and review possible illegal river sand mining in Tamil Nadu. You look at marked sites, check satellite images, and decide if a site needs a field check. A human must always verify. The app never sends an alert by itself.',
    howTo: [
      'Use the left menu to move between pages.',
      'Click "Guided Demo" at any time to open this guide again.',
      'Click "Next Step" below to see each page, or click a green button to go to that page now.',
      'Green = OK, orange = high risk, red = critical risk.',
    ],
  },
  {
    title: '1. Overview: The Command Centre',
    nav: 'overview',
    description:
      'This is the home page. It shows the main numbers, a small map, and the latest flagged sites.',
    howTo: [
      'Read the cards at the top: river stretches, flagged sites, high-risk sites and pending checks.',
      'Use the River Filter, District Filter and Risk Category lists to narrow the data.',
      'Click a marker on the map to see its details.',
      'Click "Full Map" to open the big map.',
    ],
    actionLabel: 'Go to Overview',
  },
  {
    title: '2. River Surveillance Map',
    nav: 'surveillance',
    description:
      'This page shows the monitored river stretches, the mining lease areas, and the flagged sites on a map.',
    howTo: [
      'Click "Satellite" or "Dark" at the top right of the map to change the background.',
      'Use the layer buttons to show or hide rivers, lease areas and flagged sites.',
      'Click a marker to see its details and risk score.',
      'Use the list beside the map to open a site report.',
    ],
    actionLabel: 'Open Surveillance Map',
  },
  {
    title: '3. Satellite Analysis (Before and After)',
    nav: 'analysis',
    description:
      'Compare two satellite images of the same river place, one earlier and one recent. The app marks areas that changed.',
    howTo: [
      'Pick a River Stretch from the list.',
      'Pick an Earlier image and a Recent image, or keep the preloaded demo pair.',
      'Click the run button to start the change analysis.',
      'Look at the highlighted areas and the change score. A high score means more change.',
    ],
    actionLabel: 'Run Satellite Analysis',
  },
  {
    title: '4. Mining Zones: Is Mining Allowed Here?',
    nav: 'zones',
    description:
      'This page checks if a point is inside an approved mining area, or near one.',
    howTo: [
      'Type a Latitude and a Longitude, or click "Locate" on a site in another page.',
      'Set the Buffer in metres to check the area around the point.',
      'Click the check button to see the result: inside an approved boundary, outside it, or needs manual check.',
      'Upload a GeoJSON file if you want to test your own boundary data.',
    ],
    actionLabel: 'Inspect Mining Zones',
  },
  {
    title: '5. Detection Reports and Evidence PDF',
    nav: 'reports',
    description:
      'This page shows the full details of each flagged site, with images and the risk breakdown.',
    howTo: [
      'Click a site in the list on the left.',
      'Look at the Before, After and Overlay images, and read the risk reasons.',
      'Change the inspection status and add a note when a reviewer checks the site.',
      'Click the PDF button to download an evidence brief.',
    ],
    actionLabel: 'Open Detection Reports',
  },
  {
    title: '6. Environmental Indicators',
    nav: 'environmental',
    description:
      'This page shows changes in the river over time, such as exposed sand, channel shift and bank erosion.',
    howTo: [
      'Pick a river stretch to see its trend cards.',
      'Compare the latest values with the earlier dates in the table.',
      'Use this page as extra context for a flagged site, not as proof of illegal mining.',
    ],
    actionLabel: 'View Environmental Monitoring',
  },
  {
    title: '7. Evidence Centre',
    nav: 'evidence',
    description:
      'This page collects all proof for one site in one place: images, source details and review status.',
    howTo: [
      'Pick a detection record from the list.',
      'Read the analysis and source metadata.',
      'Check the boundary result and the inspection status.',
      'Use this page before you approve an alert.',
    ],
    actionLabel: 'Open Evidence Centre',
  },
  {
    title: '8. Alerts: Send After Review',
    nav: 'alerts',
    description:
      'This page creates alerts. An alert goes out only after a person approves it.',
    howTo: [
      'Pick a detection record and add a reviewer note.',
      'Click the button to draft the alert.',
      'Type a reviewer name, then click Approve to allow the alert.',
      'Open the Notification history to see past alerts. In demo mode, the app does not send real SMS or email.',
    ],
    actionLabel: 'Open Alerts',
  },
  {
    title: 'Demo Notice',
    nav: 'about',
    description:
      'You have reached the end of the guide.',
    howTo: [
      'All data in this demo is synthetic. Rivers, images, alerts and mining areas are sample data for testing only.',
      'The app helps you find sites that need a check. It does not prove that mining is illegal.',
      'Open the About page for more details on how the app works.',
    ],
    actionLabel: 'Open About',
  },
];

export const GuidedDemoModal: React.FC<GuidedDemoModalProps> = ({ open, onClose, onNavigate }) => {
  const [stepIdx, setStepIdx] = useState(0);
  if (!open) return null;

  const step = DEMO_STEPS[stepIdx];
  const isLast = stepIdx === DEMO_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-white border border-emerald-300 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-700">
              Demo Guide · Step {stepIdx + 1} of {DEMO_STEPS.length}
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

        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="flex items-center gap-2">
            {DEMO_STEPS.map((s, idx) => (
              <button
                key={s.title}
                onClick={() => setStepIdx(idx)}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  idx === stepIdx ? 'bg-emerald-500' : idx < stepIdx ? 'bg-emerald-500' : 'bg-slate-100'
                }`}
                title={s.title}
                aria-label={s.title}
              />
            ))}
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{step.description}</p>

          <div className="p-3.5 rounded-lg bg-emerald-50/60 border border-emerald-200">
            <div className="text-xs font-semibold text-emerald-800 mb-2">How to use this page</div>
            <ul className="space-y-1.5">
              {step.howTo.map((line, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                  <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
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
                disabled={isLast}
                onClick={() => setStepIdx((i) => Math.min(DEMO_STEPS.length - 1, i + 1))}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40"
              >
                Next Step
              </button>
            </div>

            {step.actionLabel && (
              <button
                onClick={() => {
                  if (step.nav) onNavigate(step.nav);
                  onClose();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                {isLast ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> {step.actionLabel}
                  </>
                ) : (
                  <>
                    {step.actionLabel} <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
