---
version: 1
name: SandShield River Monitoring
description: "A field-ready civic intelligence design for river-sand-mining surveillance. The look is grounded in river and earth: deep teal-slate ink, stone/sand surfaces, muted olive for healthy signals, and restrained amber/red for risk. It borrows IBM Carbon's discipline (flat surfaces, thin rules, square corners, clear type hierarchy, data-first layouts) but replaces corporate blue with river teal and removes glossy/gradient 'AI' styling. The result should feel like a trustworthy monitoring instrument used by environmental authorities — calm, legible, evidence-led."

design:
  archetype: "Civic field instrument / environmental monitoring console"
  mood: ["trustworthy", "grounded", "calm", "technical", "natural"]
  principles:
    - "Evidence first: data, maps, and imagery lead; decoration never competes."
    - "Flat and legible: thin borders, no glows, no purple/blue AI gradients, no glassmorphism."
    - "Earthy, not rustic: river teal + sand/stone neutrals; color carries meaning (risk/status), not branding flair."
    - "Human review is visible: every detection reads as an alert requiring authorized verification."
    - "Dense but calm: dashboards pack information with clear hierarchy, spacing, and tabular numerals."
    - "Live by default: live mode is the normal state; demo mode is opt-in and clearly marked."

colors:
  # Core (river/ink)
  ink: "#142625"            # primary text, deep river-slate
  ink-muted: "#4b5f5d"      # secondary text
  ink-subtle: "#6f7f7c"     # tertiary/meta
  canvas: "#f6f7f5"         # app background (warm stone, not cold blue)
  surface: "#ffffff"        # cards/panels
  surface-alt: "#f0f3f1"    # muted panels, table headers, map chrome
  surface-sand: "#f4f1ea"   # subtle earthy highlight (use sparingly)

  # Brand/action (river teal, replaces generic SaaS green/blue)
  primary: "#1f6a5a"        # primary actions, active nav, key lines
  primary-hover: "#185447"
  primary-soft: "#e7f1ee"   # tinted backgrounds
  on-primary: "#ffffff"

  # Lines
  line: "#d7dfdc"           # default border/hairline
  line-strong: "#9fb2ac"    # emphasis border

  # Semantic (restrained, never neon)
  risk-low: "#3f8f6b"       # muted olive-green
  risk-medium: "#c48a1d"    # amber
  risk-high: "#d46a2c"      # burnt orange
  risk-critical: "#c44b4b"  # muted red
  info: "#3a7d89"           # river blue-teal for neutral info
  success: "#3f8f6b"
  warning: "#c48a1d"
  danger: "#c44b4b"

  # Map/imagery accents (use on map only, sparingly in UI)
  river-line: "#2f7f77"
  corridor-fill: "#1f6a5a"
  zone-approved: "#6a8f5e"
  zone-expired: "#c48a1d"

typography:
  # Grounded, highly legible. Prefer a humanist/grotesk with clear numerals.
  # Recommended: "Source Sans 3" (or IBM Plex Sans) for UI; "JetBrains Mono" for IDs/coords/scores.
  sans: "'Source Sans 3', 'IBM Plex Sans', 'Segoe UI', system-ui, -apple-system, sans-serif"
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"

  scale:
    display:   { size: "32px", weight: 600, lineHeight: 1.2,  tracking: "-0.01em" } # page titles
    h1:        { size: "24px", weight: 600, lineHeight: 1.25, tracking: "-0.01em" }
    h2:        { size: "18px", weight: 600, lineHeight: 1.3,  tracking: "0" }
    h3:        { size: "15px", weight: 600, lineHeight: 1.4,  tracking: "0" }
    body:      { size: "14px", weight: 400, lineHeight: 1.6,  tracking: "0" }
    body-sm:   { size: "13px", weight: 400, lineHeight: 1.55, tracking: "0" }
    label:     { size: "12px", weight: 600, lineHeight: 1.4,  tracking: "0.01em" }
    meta:      { size: "11px", weight: 500, lineHeight: 1.4,  tracking: "0.02em" }

  notes:
    - "Use tabular numerals for metrics/tables (font-variant-numeric: tabular-nums)."
    - "Avoid ultra-light display weights; this is an operational tool, not a marketing hero."
    - "Monospace for detection IDs, coordinates, dates, scores, and code-like values."

spacing:
  base: 4px
  scale: [4, 8, 12, 16, 24, 32, 48]
  page-padding: "24px"
  card-padding: "16px"
  section-gap: "24px"
  density: "comfortable-compact" # denser than marketing, airier than a trading terminal

radius:
  none: "0px"      # data tables, map chrome where appropriate
  sm: "4px"        # inputs, badges, buttons (default)
  md: "6px"        # cards, panels
  lg: "8px"        # modals, large containers (max)
  rule: "Keep corners small (2-6px). No pill-heavy UI except small status chips."

borders_and_shadow:
  border: "1px solid #d7dfdc"
  border-strong: "1px solid #9fb2ac"
  shadow: "none"                  # default: no shadow (Carbon-like flatness)
  shadow-raised: "0 1px 2px rgba(20,38,37,0.06)" # only for floating menus/modals if needed
  rule: "Separate with borders and surface color, not drop shadows."

layout:
  shell:
    nav: "Left sidebar, fixed width ~256px, white surface, thin right border."
    topbar: "Slim top bar with page title, context (Tamil Nadu / mode), and operator area."
    content: "Max content width fluid; use a 12-col grid for dashboard cards."
  dashboard:
    - "KPI row (4-5 cards) above map + chart."
    - "Primary map/chart pair uses 2/3 + 1/3 split on desktop."
    - "Tables/lists below; keep actions inline and obvious."
  map:
    - "Map is a key evidence surface: neutral chrome, clear legend, risk colors only on markers."
    - "Do not tint the whole UI to match the map; keep UI light and calm."

components:
  buttons:
    primary: "Solid river-teal (#1f6a5a), white text, 4-6px radius, no gradient, no glow."
    secondary: "White/surface fill, 1px line border, ink text; hover to surface-alt."
    quiet: "Text-only/ghost for low-emphasis actions."
    danger: "Muted red, used only for destructive/critical actions."
  cards:
    style: "White surface, 1px #d7dfdc border, 6px radius, no shadow, 16px padding."
    header: "Title (14-15px semibold) + small meta/action right-aligned."
  badges:
    shape: "Small radius (4px) or compact pill, thin border + tinted background."
    risk: { low: "olive tint", medium: "amber tint", high: "orange tint", critical: "red tint" }
    status: "Neutral slate/teal tints; verified = olive, pending = amber, critical action = red."
  tables:
    style: "Simple rows, thin horizontal rules, sticky/clear header, generous row padding."
    numerics: "Right-align numbers/scores; tabular numerals."
  inputs:
    style: "White fill, 1px #d7dfdc border, 4px radius; focus ring 2px primary-soft + primary border."
  charts:
    palette: ["#1f6a5a", "#3a7d89", "#6a8f5e", "#c48a1d", "#d46a2c", "#c44b4b"]
    style: "Muted fills, thin gridlines (#e6ecea), no 3D, no heavy gradients."
  alerts_banners:
    info: "Teal-tinted background, teal border/text."
    warning: "Sand/amber-tinted, amber border."
    danger: "Red-tinted, red border."
    note: "Always include the human-verification disclaimer near detection outputs."

live_mode_flow:
  # Live mode starts with an empty database. Keep each step visible and simple.
  default: "DEMO_MODE=false is the default. Demo data and DEMO labels show only when demo mode is on or the row is marked is_demo."
  steps:
    - "Empty state on Overview: short live wording and a button that opens Satellite Analysis."
    - "Add river stretch form on Satellite Analysis: name, river, district, latitude, longitude, width in km. It creates a LIVE-xxxxxx stretch with a square boundary."
    - "Fetch Sentinel-2 pair: pick the earliest and latest observation by date, then show both dates clearly."
    - "Run change analysis: show progress, then show result cards with evidence images and the risk score."
    - "Save report: the detection appears on Overview and in Detection Reports."
  auth:
    - "No login page. The operator signs in or registers on the Settings page. Write actions use a Bearer token."
    - "If a write action has no token, show a calm inline message that points to Settings."
  labels:
    - "Banner, river filter option, map title, KPI subtitle, map legend, and header subtitle switch between live wording and demo wording."
    - "Map popups use the data flag (is_demo), not the mode name."
  copy:
    - "Live empty state text: no stretches yet, add one to start monitoring."
    - "Keep the human-review reminder in both live and demo mode."

iconography:
  style: "Simple line icons (Lucide), 16-20px, stroke ~1.75px."
  color: "Inherit text color; use semantic color only for status/risk."

imagery:
  - "Use real satellite/map imagery and simple diagrams; no abstract AI blobs, no 3D robots, no neon gradients."
  - "When showing before/after, label clearly with date/source and keep frames neutral."

do:
  - "Use river teal (#1f6a5a) as the single main accent."
  - "Keep surfaces light (white/stone) with dark slate text."
  - "Show risk with muted semantic colors; keep them consistent across map, badges, charts."
  - "Make detection IDs, coordinates, scores, and dates monospace/tabular."
  - "Keep copy factual and calm; mark demo/synthetic data clearly."
  - "Use live wording by default; switch to demo wording only when demo data is shown."

dont:
  - "No purple/indigo AI gradients, no neon glow, no glassmorphism."
  - "No oversized rounded corners or pill-everything."
  - "No decorative hero illustrations that compete with evidence."
  - "No greenwashing: don't imply detections are proven illegal mining."
  - "No dark navy SaaS theme by default; keep the primary workspace light and field-readable."

tailwind_mapping:
  # Suggested token mapping when applying to this codebase (Tailwind)
  text: "text-[#142625] / text-slate-800"
  muted: "text-[#4b5f5d]"
  canvas: "bg-[#f6f7f5]"
  surface: "bg-white border border-[#d7dfdc] rounded-md"
  primary_btn: "bg-[#1f6a5a] hover:bg-[#185447] text-white rounded"
  primary_tint: "bg-[#e7f1ee] text-[#185447] border border-[#b9d5ce]"
  focus: "focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/20 focus:border-[#1f6a5a]"

accessibility:
  - "Minimum text contrast WCAG AA on light surfaces."
  - "Never rely on color alone for risk/status; always pair with label + icon/shape."
  - "Visible focus states on all interactive controls."
  - "Map markers must have text equivalents in lists/popups."

notes:
  based_on: "Structural discipline inspired by IBM Carbon / getdesign.md IBM design (free), rethemed for river/earth environmental monitoring to avoid generic AI-SaaS styling."
  apply_to: "SandShield AI (React + Tailwind + Leaflet + Recharts)."
  live_mode_note: "Updated for live mode: POST /api/rivers adds a stretch, Sentinel-2 fetch and change analysis run from Satellite Analysis, and demo labels are conditional on demo mode or is_demo rows."
