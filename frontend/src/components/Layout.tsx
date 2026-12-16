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
  LogOut,
  Menu,
  PlayCircle,
  Satellite,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { AuthUser, NavSection } from '../types';

interface LayoutProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  demoMode: boolean;
  backendHealthy: boolean;
  onOpenDemoTour: () => void;
  user: AuthUser;
  onLogout: () => void;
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
  user,
  onLogout,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const initials =
    user.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'U';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 select-none">
      <div className="px-5 py-5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-slate-900">SandShield AI</div>
            <div className="text-[11px] text-emerald-700 font-mono">INNOVATHON 2026</div>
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
                Tamil Nadu river surveillance · synthetic demonstration data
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
                {initials}
              </span>
              <span className="text-left hidden sm:block leading-tight">
                <span className="block text-xs font-semibold text-slate-900 max-w-[130px] truncate">{user.name}</span>
                <span className="block text-[10px] text-emerald-700">How to use · Tour</span>
              </span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-rose-700 hover:border-rose-200"
            >
              <LogOut className="w-4 h-4" />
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
