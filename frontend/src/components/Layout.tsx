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
    <rect width="40" height="40" rx="6" fill="#1f6a5a" />
    <path
      d="M20 7.2l10.2 3.9v8.8c0 6.1-4.2 10.8-10.2 13-6-2.2-10.2-6.9-10.2-13v-8.8L20 7.2z"
      fill="none"
      stroke="#e7f1ee"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M12 20.2c2.7-2.2 5.3-2.2 8 0s5.3 2.2 8 0"
      fill="none"
      stroke="#f3efe6"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M14.2 24.8c1.9-1.4 3.9-1.4 5.8 0s3.9 1.4 5.8 0"
      fill="none"
      stroke="#b9d5ce"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="20" cy="14.2" r="1.7" fill="#d7c9a6" />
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
 <div className="flex flex-col h-full bg-white border-r border-[#d7dfdc] w-64 select-none">
 <div className="px-5 py-5 border-b border-[#d7dfdc] flex items-center justify-between">
 <div className="flex items-center gap-3">
 <BrandMark className="w-10 h-10 shrink-0 drop-" />
 <div>
 <div className="text-[15px] font-bold tracking-tight text-[#142625] leading-tight">
 Sand<span className="text-[#1f6a5a]">Shield</span> AI
 </div>
 <div className="text-[10px] tracking-[0.14em] text-[#1f6a5a] font-mono">INNOVATHON 2026</div>
 </div>
 </div>
 <button
 onClick={() => setMobileOpen(false)}
 className="lg:hidden p-1 text-[#4b5f5d] hover:text-[#142625]"
 aria-label="Close navigation"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="px-4 py-3 border-b border-[#d7dfdc]">
 <button
 onClick={() => {
 onOpenDemoTour();
 setMobileOpen(false);
 }}
 className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#edf5f2] hover:bg-[#e1eeea] border border-[#b9d5ce] text-[#185447] text-xs font-medium transition-colors"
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
 ? 'bg-[#edf5f2] text-[#185447] border border-[#b9d5ce]'
 : 'text-[#4b5f5d] hover:text-[#142625] hover:bg-[#f0f3f1] border border-transparent'
 }`}
 >
 <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#1f6a5a]' : 'text-[#4b5f5d]'}`} />
 <span className="truncate">{item.label}</span>
 </button>
 );
 })}
 </nav>

 <div className="p-4 border-t border-[#d7dfdc] space-y-2.5 text-xs">
 <div className="flex items-center justify-between">
 <span className="text-[#4b5f5d]">API Connectivity</span>
 <span
 className={`inline-flex items-center gap-1.5 font-mono ${
 backendHealthy ? 'text-[#1f6a5a]' : 'text-[#b84a4a]'
 }`}
 >
           <span className={`w-2 h-2 rounded-full ${backendHealthy ? 'bg-[#3f8f6b]' : 'bg-[#c44b4b]'}`} />
 {backendHealthy ? 'Connected' : 'Offline'}
 </span>
 </div>
 <div className="p-2.5 rounded-lg bg-[#fbf6ea] border border-[#ead9a8] text-[#9a6708] leading-relaxed">
 <div className="flex items-center gap-1.5 font-semibold text-[#9a6708] mb-1">
 <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
 Verification Policy
 </div>
 Detections flag potentially suspicious changes only. Authorized human verification is mandatory.
 </div>
 </div>
 </div>
 );

 return (
 <div className="min-h-screen flex bg-[#f6f7f5] text-[#142625]">
 {/* Desktop Sidebar */}
 <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

 {/* Mobile Drawer */}
 {mobileOpen && (
 <div className="fixed inset-0 z-50 lg:hidden flex">
 <div className="fixed inset-0 bg-[#142625]/30" onClick={() => setMobileOpen(false)} />
 <div className="relative z-10">{sidebarContent}</div>
 </div>
 )}

 {/* Main Column */}
 <div className="flex-1 flex flex-col min-w-0">
 <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#d7dfdc] px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
 <div className="flex items-center gap-3">
 <button
 onClick={() => setMobileOpen(true)}
 className="lg:hidden p-2 rounded-lg bg-[#f0f3f1] text-[#1f3331] hover:bg-[#e6ecea]"
 aria-label="Open navigation"
 >
 <Menu className="w-5 h-5" />
 </button>
 <div>
 <h1 className="text-sm sm:text-base font-semibold text-[#142625]">
 {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
 </h1>
 <p className="text-[11px] text-[#4b5f5d] hidden sm:block">
 {demoMode
 ? 'Tamil Nadu river surveillance · synthetic demonstration data'
 : 'Tamil Nadu river surveillance · live monitoring'}
 </p>
 </div>
 </div>

 <div className="flex items-center gap-2.5 flex-wrap">
 {demoMode && (
 <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#edf5f2] border border-[#b9d5ce] text-[#185447] text-xs font-medium">
 <span className="w-1.5 h-1.5 rounded-full bg-[#edf5f2]" />
 DEMO MODE · Synthetic Dataset
 </span>
 )}
 <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#f0f3f1] border border-[#c8d5d1] text-[#3f5250] text-xs">
 <AlertTriangle className="w-3.5 h-3.5 text-[#c48a1d]" />
 Requires Authorized Human Review
 </span>
 <button
 type="button"
 onClick={onOpenDemoTour}
 title="Open the guided tour: how to use this app"
 className="inline-flex items-center gap-2 rounded-lg border border-[#d7dfdc] bg-white hover:bg-[#edf5f2] hover:border-[#9fc4b9] px-2 py-1.5 transition-colors"
 >
 <span className="w-7 h-7 rounded-full bg-[#1f6a5a] text-white text-[11px] font-semibold flex items-center justify-center">
 OP
 </span>
 <span className="text-left hidden sm:block leading-tight">
 <span className="block text-xs font-semibold text-[#142625] max-w-[130px] truncate">Operator</span>
 <span className="block text-[10px] text-[#1f6a5a]">How to use · Tour</span>
 </span>
 </button>
 </div>
 </header>

 <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">{children}</main>

 <footer className="border-t border-[#d7dfdc] bg-white px-4 lg:px-6 py-3 text-xs text-[#4b5f5d] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
 <span>
 SandShield AI identifies potentially suspicious geospatial changes. Satellite-based detections do not
 independently establish illegal mining. All findings require verification by authorized personnel.
 </span>
 <span className="font-mono text-[#6f7f7c] shrink-0">v1.0.0 · INNOVATHON 2026</span>
 </footer>
 </div>
 </div>
 );
};
