import { useEffect, useState } from 'react';
import { api } from './api/client';
import { GuidedDemoModal } from './components/GuidedDemoModal';
import { Layout } from './components/Layout';
import { AboutPage } from './pages/AboutPage';
import { AlertsPage } from './pages/AlertsPage';
import { DetectionReportsPage } from './pages/DetectionReportsPage';
import { EnvironmentalPage } from './pages/EnvironmentalPage';
import { EvidenceCentrePage } from './pages/EvidenceCentrePage';
import { MiningZonesPage } from './pages/MiningZonesPage';
import { OverviewPage } from './pages/OverviewPage';
import { SatelliteAnalysisPage } from './pages/SatelliteAnalysisPage';
import { SettingsPage } from './pages/SettingsAboutPage';
import { SurveillancePage } from './pages/SurveillancePage';
import type { DetectionRecord, MapFocusTarget, NavSection } from './types';

export function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [demoMode, setDemoMode] = useState(true);
  const [backendHealthy, setBackendHealthy] = useState(false);
  const [demoTourOpen, setDemoTourOpen] = useState(false);
  const [selectedDetection, setSelectedDetection] = useState<DetectionRecord | null>(null);
  const [mapFocusTarget, setMapFocusTarget] = useState<MapFocusTarget | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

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

  return (
    <>
      <Layout
        activeNav={activeNav}
        onSelectNav={selectNav}
        demoMode={demoMode}
        backendHealthy={backendHealthy}
        onOpenDemoTour={() => setDemoTourOpen(true)}
      >
        {activeNav === 'overview' && (
          <OverviewPage
            key={`ov-${refreshToken}`}
            demoMode={demoMode}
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
            key={`an-${refreshToken}`}
            demoMode={demoMode}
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
