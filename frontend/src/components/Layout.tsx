import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Compass,
  FileCheck2,
  FileText,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  PlayCircle,
  Satellite,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { NavSection } from '../types';

interface LayoutProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  demoMode: boolean;
  backendHealthy: boolean;
  onOpenDemoTour: () => void;
  children: React.ReactNode;
}

const BrandMark: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="ss-brand-gradient" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#34d399" />
        <stop offset="55%" stopColor="#059669" />
        <stop offset="100%" stopColor="#065f46" />
      </linearGradient>
    </defs>
    <rect width="40" height="40" rx="11" fill="url(#ss-brand-gradient)" />
    <path
      d="M20 6.5l11 4.2v9.6c0 6.7-4.6 11.8-11 14.2-6.4-2.4-11-7.5-11-14.2v-9.6l11-4.2z"
      fill="#ffffff"
      fillOpacity="0.14"
      stroke="#ffffff"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <circle cx="20" cy="13.4" r="2" fill="#fde68a" />
    <path
      d="M11.5 20.6c2.8-2.4 5.7-2.4 8.5 0s5.7 2.4 8.5 0"
      fill="none"
      stroke="#ffffff"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M14 25.6c2-1.6 4-1.6 6 0s4 1.6 6 0"
      fill="none"
      stroke="#a7f3d0"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);

const NAV_ITEMS: { id: NavSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'surveillance', label: 'River Surveillance', icon: MapIcon },
  { id: 'analysis', label: 'Satellite Analysis', icon: Satellite },
  { id: 'reports', label: 'Detection Reports', icon: FileText },
  { id: 'zones', label: 'Mining Zones', icon: Layers },
  { id: 'environmental', label: 'Environmental Monitoring', icon: Activity },
  { id: 'evidence', label: 'Evidence Centre', icon: FileCheck2 },
  { id: 'alerts', label: 'Alerts & Notifications', icon: AlertTriangle },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About', icon: Compass },
];

export const Layout: React.FC<LayoutProps> = ({
  activeNav,
  onSelectNav,
  demoMode,
  backendHealthy,
  onOpenDemoTour,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 select-none">
      <div className="px-5 py-5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandMark className="w-10 h-10 shrink-0 drop-shadow-sm" />
          <div>
            <div className="text-[15px] font-bold tracking-tight text-slate-900 leading-tight">
              Sand<span className="text-emerald-700">Shield</span> AI
            </div>
            <div className="text-[10px] tracking-[0.14em] text-emerald-700 font-mono">INNOVATHON 2026</div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-slate-600 hover:text-slate-900"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-slate-200">
        <button
          onClick={() => {
            onOpenDemoTour();
            setMobileOpen(false);
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-medium transition-colors"
        >
          <PlayCircle className="w-4 h-4" />
          Guided 3–5 Min Demo Tour
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectNav(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-700' : 'text-slate-600'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-600">API Connectivity</span>
          <span
            className={`inline-flex items-center gap-1.5 font-mono ${
              backendHealthy ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${backendHealthy ? 'bg-emerald-500' : 'bg-rose-500'}`} />
            {backendHealthy ? 'Connected' : 'Offline'}
          </span>
        </div>
        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 leading-relaxed">
          <div className="flex items-center gap-1.5 font-semibold text-amber-700 mb-1">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            Verification Policy
          </div>
          Detections flag potentially suspicious changes only. Authorized human verification is mandatory.
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-slate-100 text-slate-800 hover:bg-slate-200"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-semibold text-slate-900">
                {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
              </h1>
              <p className="text-[11px] text-slate-600 hidden sm:block">
                {demoMode
                  ? 'Tamil Nadu river surveillance · synthetic demonstration data'
                  : 'Tamil Nadu river surveillance · live monitoring'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {demoMode && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                DEMO MODE · Synthetic Dataset
              </span>
            )}
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-300 text-slate-700 text-xs">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              Requires Authorized Human Review
            </span>
            <button
              type="button"
              onClick={onOpenDemoTour}
              title="Open the guided tour: how to use this app"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 px-2 py-1.5 transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-[11px] font-semibold flex items-center justify-center">
                OP
              </span>
              <span className="text-left hidden sm:block leading-tight">
                <span className="block text-xs font-semibold text-slate-900 max-w-[130px] truncate">Operator</span>
                <span className="block text-[10px] text-emerald-700">How to use · Tour</span>
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">{children}</main>

        <footer className="border-t border-slate-200 bg-white px-4 lg:px-6 py-3 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            SandShield AI identifies potentially suspicious geospatial changes. Satellite-based detections do not
            independently establish illegal mining. All findings require verification by authorized personnel.
          </span>
          <span className="font-mono text-slate-500 shrink-0">v1.0.0 · INNOVATHON 2026</span>
        </footer>
      </div>
    </div>
  );
};
