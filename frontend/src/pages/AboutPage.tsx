import React from 'react';
import {
 Activity,
 AlertTriangle,
 Compass,
 Database,
 FileText,
 GitBranch,
 Layers,
 Satellite,
 ShieldCheck,
 Target,
} from 'lucide-react';

interface SectionProps {
 icon: React.ComponentType<{ className?: string }>;
 title: string;
 children: React.ReactNode;
}

const cardCls = 'rounded-md bg-white border border-[#d7dfdc] p-5';

function Section({ icon: Icon, title, children }: SectionProps) {
 return (
 <section className={cardCls}>
 <h3 className="text-sm font-semibold text-[#142625] flex items-center gap-2 mb-3">
 <Icon className="w-4 h-4 text-[#1f6a5a]" />
 {title}
 </h3>
 <div className="text-xs text-[#3f5250] leading-relaxed space-y-3">{children}</div>
 </section>
 );
}

export const AboutPage: React.FC = () => {
 return (
 <div className="space-y-6 max-w-6xl">
 <div className="rounded-md bg-white border border-[#d7dfdc] p-6">
 <div className="flex flex-wrap items-start justify-between gap-4">
 <div>
 <div className="flex items-center gap-2 text-[#1f6a5a]">
 <Compass className="w-5 h-5" />
 <span className="text-[11px] font-mono uppercase tracking-wider">INNOVATHON 2026 Prototype</span>
 </div>
 <h2 className="text-xl font-semibold text-[#142625] mt-2">About SandShield AI</h2>
 <p className="text-sm text-[#3f5250] mt-2 max-w-3xl leading-relaxed">
 SandShield AI is an environmental intelligence prototype that helps reviewers find, score, document, and
 triage <strong>potentially suspicious</strong> river sand extraction changes. It is a decision-support
 tool, not an enforcement system and not a source of legal findings.
 </p>
 </div>
 <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#edf5f2] border border-[#b9d5ce] text-[#185447] text-xs font-medium">
 <ShieldCheck className="w-3.5 h-3.5" /> Human verification required
 </span>
 </div>
 <div className="mt-5 rounded-lg bg-[#fbf6ea] border border-[#ead9a8] px-4 py-3 text-xs text-[#9a6708] leading-relaxed">
 <strong>Important:</strong> Satellite-based change detection does not independently establish illegal mining.
 All preloaded Tamil Nadu demonstration records are synthetic and must never be presented as verified
 real-world incidents.
 </div>
 </div>

 <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
 <Section icon={Target} title="The problem this addresses">
 <p>
 River sand extraction can alter bars and banks in ways that are difficult to monitor across long corridors
 with field visits alone. Reviewers need a repeatable way to compare imagery, see where changes occurred,
 relate them to available permission boundaries, and keep an auditable record of human decisions.
 </p>
 <p>
 The prototype demonstrates an end-to-end workflow for that triage process. It does not replace site
 inspection, legal review, or the authoritative records held by competent authorities.
 </p>
 </Section>

 <Section icon={Satellite} title="How satellite monitoring works here">
 <p>
 The active <code className="font-mono text-[#142625]">BaselineCVChangeDetector</code> compares Before and
 After images. It checks dimensions, applies Hanning-windowed phase-correlation alignment when possible,
 screens likely cloud/glint pixels, normalizes illumination, and combines CIE LAB distance with a bare-sand
 spectral proxy. Morphological filtering and contour extraction produce highlighted regions and an estimated
 changed area.
 </p>
 <p>
 A separate explainable risk engine produces a 0–100 score from six configurable factors: change magnitude,
 persistence, channel proximity, permission-boundary relationship, historical activity, and imagery
 reliability. The reported confidence is a signal-to-noise measure, not supervised model accuracy.
 </p>
 <p>
 Optional live acquisition can fetch public Copernicus Sentinel-2 L2A scenes from AWS Open Data, or use
 Copernicus Data Space credentials when configured. Demo mode instead uses synthetic imagery so the app runs
 without external keys.
 </p>
 </Section>

 <Section icon={Database} title="Actual data sources & provenance">
 <ul className="list-disc pl-5 space-y-1.5">
 <li>
 <strong>Demo mode:</strong> synthetic Tamil Nadu river corridors near Erode, Karur, Madurai and
 Tirunelveli, synthetic multi-temporal imagery, synthetic environmental indicators, and synthetic mining
 permission polygons.
 </li>
 <li>
 <strong>User input:</strong> operators may upload their own Before/After images and GeoJSON permission
 boundaries. Those files remain local to the running application.
 </li>
 <li>
 <strong>Optional live imagery:</strong> public Sentinel-2 L2A COG scenes on AWS Open Data; optional
 Copernicus Data Space OAuth client for provider-side rendering.
 </li>
 <li>
 <strong>Map basemap:</strong> Esri tile services require internet access. Vector overlays come from the
 local backend database.
 </li>
 </ul>
 <p>
 No government permission registry, government contact list, or official incident feed is bundled with this
 prototype.
 </p>
 </Section>

 <Section icon={GitBranch} title="Review & verification workflow">
 <ol className="list-decimal pl-5 space-y-1.5">
 <li>Detect potentially suspicious change from an image pair or demo observation pair.</li>
 <li>Inspect risk factors, uncertainty notes, imagery panels, and permission-boundary comparison.</li>
 <li>Record triage status with an audit log: Newly detected → Under review → Field verification required → Verified by authorized reviewer / Closed.</li>
 <li>Generate a PDF evidence dossier containing imagery, methodology, factors, limitations, and the human-verification notice.</li>
 <li>Optionally draft an alert and require explicit administrator approval before any configured SMS/email provider call.</li>
 </ol>
 <p>
 Notification history records provider responses and timestamps. In demo mode every record is marked
 “Demo notification – not sent”; even provider acceptance in production is not reported as confirmed delivery
 to a government authority.
 </p>
 </Section>

 <Section icon={FileText} title="Objectives & limitations">
 <p className="font-medium text-[#142625]">Objectives</p>
 <ul className="list-disc pl-5 space-y-1">
 <li>Make geospatial screening reproducible and explainable.</li>
 <li>Keep human review and audit history central to the workflow.</li>
 <li>Separate clearly labelled synthetic demonstration data from operator-supplied or live imagery.</li>
 </ul>
 <p className="font-medium text-[#142625] pt-1">Limitations</p>
 <ul className="list-disc pl-5 space-y-1">
 <li>The detector is deterministic baseline computer vision, not a trained classification model.</li>
 <li>Seasonal drawdown, monsoon sediment movement, and floodplain agriculture can resemble disturbance.</li>
 <li>“Outside available approved boundaries” only refers to polygons currently loaded in the system.</li>
 <li>No supervised accuracy claim is made because labelled ground-truth mining imagery is not bundled.</li>
 <li>Basemap tiles need internet connectivity; offline use shows vector overlays without tile imagery.</li>
 </ul>
 </Section>

 <Section icon={Layers} title="Technology used">
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div className="rounded-lg bg-[#f6f7f5] border border-[#d7dfdc] p-3">
 <div className="font-medium text-[#142625] mb-1">Frontend</div>
 React 18, TypeScript, Vite, Tailwind CSS, React-Leaflet / Leaflet, Recharts, Lucide icons.
 </div>
 <div className="rounded-lg bg-[#f6f7f5] border border-[#d7dfdc] p-3">
 <div className="font-medium text-[#142625] mb-1">Backend</div>
 Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, SQLite by default; PostgreSQL/PostGIS via configuration.
 </div>
 <div className="rounded-lg bg-[#f6f7f5] border border-[#d7dfdc] p-3">
 <div className="font-medium text-[#142625] mb-1">Geospatial / CV</div>
 OpenCV, NumPy, Pillow, Shapely, GeoPandas, ReportLab.
 </div>
 <div className="rounded-lg bg-[#f6f7f5] border border-[#d7dfdc] p-3">
 <div className="font-medium text-[#142625] mb-1">Notifications</div>
 Env-configured Twilio SMS or SMTP email adapters; no credentials are stored in the application database.
 </div>
 </div>
 </Section>
 </div>

 <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
 <Section icon={Compass} title="Project & team information">
 <p>
 This repository documents the project as <strong>SandShield AI — INNOVATHON 2026</strong>. Named team members,
 institutional ownership, government partnerships, and official endorsements are not published in the
 repository documentation, so none are claimed here.
 </p>
 <p>
 The application is a prototype for evaluation and demonstration. It should not be represented as an official
 government system or as a verified alerting channel.
 </p>
 </Section>

 <Section icon={Activity} title="Documentation">
 <p>Technical details are maintained in the repository documentation:</p>
 <ul className="list-disc pl-5 space-y-1 font-mono text-[11px] text-[#1f3331]">
 <li>README.md</li>
 <li>docs/ARCHITECTURE.md</li>
 <li>docs/MODEL_METHODOLOGY.md</li>
 <li>docs/DATASET.md</li>
 <li>docs/API.md</li>
 <li>docs/KNOWN_LIMITATIONS.md</li>
 </ul>
 <p className="flex items-start gap-2 text-[#9a6708]">
 <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
 Always verify findings through authorized human review before acting on them.
 </p>
 </Section>
 </div>
 </div>
 );
};

export default AboutPage;
