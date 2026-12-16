import { useEffect, useState } from 'react';
import { api } from './api/client';
import { GuidedDemoModal } from './components/GuidedDemoModal';
import { Layout } from './components/Layout';
import { AboutPage } from './pages/AboutPage';
import { AuthPage } from './pages/AuthPage';
import { AlertsPage } from './pages/AlertsPage';
import { DetectionReportsPage } from './pages/DetectionReportsPage';
import { EnvironmentalPage } from './pages/EnvironmentalPage';
import { EvidenceCentrePage } from './pages/EvidenceCentrePage';
import { MiningZonesPage } from './pages/MiningZonesPage';
import { OverviewPage } from './pages/OverviewPage';
import { SatelliteAnalysisPage } from './pages/SatelliteAnalysisPage';
import { SettingsPage } from './pages/SettingsAboutPage';
import { SurveillancePage } from './pages/SurveillancePage';
import type { AuthUser, DetectionRecord, MapFocusTarget, NavSection } from './types';

const AUTH_STORAGE_KEY = 'sandshield.auth';

function loadStoredAuth(): { user: AuthUser; token: string } | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.user?.email && parsed?.token) return { user: parsed.user, token: parsed.token };
  } catch {
    // ignore corrupt storage
  }
  return null;
}

export function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [demoMode, setDemoMode] = useState(true);
  const [backendHealthy, setBackendHealthy] = useState(false);
  const [demoTourOpen, setDemoTourOpen] = useState(false);
  const [selectedDetection, setSelectedDetection] = useState<DetectionRecord | null>(null);
  const [mapFocusTarget, setMapFocusTarget] = useState<MapFocusTarget | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [auth, setAuth] = useState<{ user: AuthUser; token: string } | null>(() => loadStoredAuth());

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const check = (attempt: number) => {
      api
        .health()
        .then((h) => {
          if (cancelled) return;
          setBackendHealthy(h.status === 'healthy');
          setDemoMode(h.demo_mode);
        })
        .catch(() => {
          if (cancelled) return;
          setBackendHealthy(false);
          // The free Render backend can sleep. Retry while it wakes up.
          if (attempt < 5) timer = window.setTimeout(() => check(attempt + 1), 10000);
        });
    };
    check(0);
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [refreshToken]);

  const openReportForDetection = (det: DetectionRecord) => {
    setSelectedDetection(det);
    setActiveNav('reports');
  };

  const openRecordOnMap = (target: MapFocusTarget) => {
    setMapFocusTarget(target);
    setActiveNav('surveillance');
  };

  const clearMapFocus = () => setMapFocusTarget(null);

  const selectNav = (nav: NavSection) => {
    setMapFocusTarget(null);
    setActiveNav(nav);
  };

  if (!auth) {
    return (
      <AuthPage
        onAuthenticated={(user, token) => {
          setAuth({ user, token });
          try {
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user, token }));
          } catch {
            // storage may be blocked; session still works in memory
          }
        }}
      />
    );
  }

  const handleLogout = () => {
    setAuth(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <Layout
        activeNav={activeNav}
        onSelectNav={selectNav}
        demoMode={demoMode}
        backendHealthy={backendHealthy}
        onOpenDemoTour={() => setDemoTourOpen(true)}
        user={auth.user}
        onLogout={handleLogout}
      >
        {activeNav === 'overview' && (
          <OverviewPage
            key={`ov-${refreshToken}`}
            onNavigate={selectNav}
            onSelectDetectionForReport={openReportForDetection}
            onViewOnMap={openRecordOnMap}
          />
        )}
        {activeNav === 'surveillance' && (
          <SurveillancePage
            key={`sv-${refreshToken}`}
            onNavigate={selectNav}
            onSelectDetectionForReport={openReportForDetection}
            onViewOnMap={openRecordOnMap}
            mapFocusTarget={mapFocusTarget}
            onClearMapFocus={clearMapFocus}
          />
        )}
        {activeNav === 'analysis' && (
          <SatelliteAnalysisPage
            onOpenDetectionReport={openReportForDetection}
            onViewOnMap={openRecordOnMap}
          />
        )}
        {activeNav === 'reports' && (
          <DetectionReportsPage
            key={`rp-${refreshToken}`}
            initialSelectedDetection={selectedDetection}
            onViewOnMap={openRecordOnMap}
          />
        )}
        {activeNav === 'zones' && (
          <MiningZonesPage key={`mz-${refreshToken}`} onViewOnMap={openRecordOnMap} />
        )}
        {activeNav === 'environmental' && (
          <EnvironmentalPage key={`en-${refreshToken}`} onViewOnMap={openRecordOnMap} />
        )}
        {activeNav === 'evidence' && (
          <EvidenceCentrePage
            key={`ev-${refreshToken}`}
            initialSelectedDetection={selectedDetection}
            onViewOnMap={openRecordOnMap}
          />
        )}
        {activeNav === 'alerts' && (
          <AlertsPage key={`al-${refreshToken}`} onViewOnMap={openRecordOnMap} />
        )}
        {activeNav === 'settings' && (
          <SettingsPage key={`se-${refreshToken}`} onDemoReset={() => setRefreshToken((n) => n + 1)} />
        )}
        {activeNav === 'about' && <AboutPage />}
      </Layout>

      <GuidedDemoModal
        open={demoTourOpen}
        onClose={() => setDemoTourOpen(false)}
        onNavigate={selectNav}
      />
    </>
  );
}

export default App;
