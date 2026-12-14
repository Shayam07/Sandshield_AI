import { useEffect, useState } from 'react';
import { api } from './api/client';
import { GuidedDemoModal } from './components/GuidedDemoModal';
import { Layout } from './components/Layout';
import { DetectionReportsPage } from './pages/DetectionReportsPage';
import { EnvironmentalPage } from './pages/EnvironmentalPage';
import { EvidenceCentrePage } from './pages/EvidenceCentrePage';
import { MiningZonesPage } from './pages/MiningZonesPage';
import { OverviewPage } from './pages/OverviewPage';
import { SatelliteAnalysisPage } from './pages/SatelliteAnalysisPage';
import { SettingsAboutPage } from './pages/SettingsAboutPage';
import { SurveillancePage } from './pages/SurveillancePage';
import type { DetectionRecord, NavSection } from './types';

export function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [demoMode, setDemoMode] = useState(true);
  const [backendHealthy, setBackendHealthy] = useState(false);
  const [demoTourOpen, setDemoTourOpen] = useState(false);
  const [selectedDetection, setSelectedDetection] = useState<DetectionRecord | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setBackendHealthy(h.status === 'healthy');
        setDemoMode(h.demo_mode);
      })
      .catch(() => setBackendHealthy(false));
  }, [refreshToken]);

  const openReportForDetection = (det: DetectionRecord) => {
    setSelectedDetection(det);
    setActiveNav('reports');
  };

  return (
    <>
      <Layout
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        demoMode={demoMode}
        backendHealthy={backendHealthy}
        onOpenDemoTour={() => setDemoTourOpen(true)}
      >
        {activeNav === 'overview' && (
          <OverviewPage
            key={`ov-${refreshToken}`}
            onNavigate={setActiveNav}
            onSelectDetectionForReport={openReportForDetection}
          />
        )}
        {activeNav === 'surveillance' && (
          <SurveillancePage
            key={`sv-${refreshToken}`}
            onNavigate={setActiveNav}
            onSelectDetectionForReport={openReportForDetection}
          />
        )}
        {activeNav === 'analysis' && (
          <SatelliteAnalysisPage onOpenDetectionReport={openReportForDetection} />
        )}
        {activeNav === 'reports' && (
          <DetectionReportsPage
            key={`rp-${refreshToken}`}
            initialSelectedDetection={selectedDetection}
          />
        )}
        {activeNav === 'zones' && <MiningZonesPage key={`mz-${refreshToken}`} />}
        {activeNav === 'environmental' && <EnvironmentalPage key={`en-${refreshToken}`} />}
        {activeNav === 'evidence' && (
          <EvidenceCentrePage
            key={`ev-${refreshToken}`}
            initialSelectedDetection={selectedDetection}
          />
        )}
        {activeNav === 'settings' && (
          <SettingsAboutPage onDemoReset={() => setRefreshToken((n) => n + 1)} />
        )}
      </Layout>

      <GuidedDemoModal
        open={demoTourOpen}
        onClose={() => setDemoTourOpen(false)}
        onNavigate={setActiveNav}
      />
    </>
  );
}

export default App;
