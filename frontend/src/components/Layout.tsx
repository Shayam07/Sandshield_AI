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

const NAV_ITEMS: { id: NavSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'surveillance', label: 'River Surveillance', icon: MapIcon },
  { id: 'analysis', label: 'Satellite Analysis', icon: Satellite },
  { id: 'reports', label: 'Detection Reports', icon: FileText },
  { id: 'zones', label: 'Mining Zones', icon: Layers },
  { id: 'environmental', label: 'Environmental Monitoring', icon: Activity },
  { id: 'evidence', label: 'Evidence Centre', icon: FileCheck2 },
  { id: 'settings', label: 'Settings & About', icon: Settings },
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
    <div className="flex flex-col h-full bg-[#091221] border-r border-slate-800/80 w-64 select-none">
      <div className="px-5 py-5 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-slate-100">SandShield AI</div>
            <div className="text-[11px] text-cyan-400/90 font-mono">INNOVATHON 2026</div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-slate-800/60">
        <button
          onClick={() => {
            onOpenDemoTour();
            setMobileOpen(false);
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-200 text-xs font-medium transition-colors"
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
                  ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">API Connectivity</span>
          <span
            className={`inline-flex items-center gap-1.5 font-mono ${
              backendHealthy ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${backendHealthy ? 'bg-emerald-400' : 'bg-rose-400'}`} />
            {backendHealthy ? 'Connected' : 'Offline'}
          </span>
        </div>
        <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200/90 leading-relaxed">
          <div className="flex items-center gap-1.5 font-semibold text-amber-300 mb-1">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            Verification Policy
          </div>
          Detections flag potentially suspicious changes only. Authorized human verification is mandatory.
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#060d18] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[#08101e]/95 backdrop-blur border-b border-slate-800/80 px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-slate-800/70 text-slate-200 hover:bg-slate-700"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-semibold text-slate-100">
                {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
              </h1>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Protecting River Ecosystems Through Intelligent Geospatial Surveillance
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {demoMode && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-500/15 border border-teal-400/35 text-teal-200 text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                DEMO MODE · Synthetic Dataset
              </span>
            )}
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800/80 border border-slate-700 text-slate-300 text-xs">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              Requires Authorized Human Review
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">{children}</main>

        <footer className="border-t border-slate-800/80 bg-[#070f1c] px-4 lg:px-6 py-3 text-xs text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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
