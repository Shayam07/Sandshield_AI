# Hackathon Demo Guide (3–5 Minute Walkthrough)

This guided walkthrough demonstrates the complete SandShield AI workflow using preloaded demonstration data (no external API keys required).

1. **Overview Command Centre (30s)**:
   - Open the app (or click **Guided 3–5 Min Demo Tour** in the sidebar).
   - Point out the `DEMO MODE · Synthetic Dataset` badge and human-verification policy.
   - Show live SQLite-backed KPIs, Risk Distribution chart, and filter by District (`Erode`) or River (`Kaveri River`).
2. **Interactive River Surveillance Map (45s)**:
   - Navigate to **River Surveillance**.
   - Toggle layers (Stretches, Corridors, Mining Zones, Detections) and click **Erode North Bar Cluster (SYNTHETIC DEMO)** to inspect coordinates, risk tier, and change overlay preview. The map opens centred on Tamil Nadu.
3. **Live Satellite Change Detection (60s)**:
   - Navigate to **Satellite Analysis**.
   - Select **Kaveri River — Erode Sandbar Corridor (SYNTHETIC DEMO)** T1 (`2026-01-12`) and T2 (`2026-03-18`), adjust sensitivity if desired, and click **Run Change Analysis**.
   - Inspect the 4-panel output (Before, Aligned After, Highlighted Bounding Regions, Difference Heatmap), alignment telemetry, and region breakdown table.
4. **Mining Permission Verification (45s)**:
   - Navigate to **Mining Zones**.
   - Click **Sample GeoJSON** to download a synthetic Tamil Nadu boundary file and upload it back, or run **Boundary Verification** on coordinates `11.344, 77.720` to demonstrate `Outside available approved boundaries` vs `Within an available approved boundary`.
5. **Explainable Risk, Status Triage & PDF Evidence (60s)**:
   - Navigate to **Detection Reports**.
   - Expand **Configure Scoring Weights** to show transparent 0–100 risk recalculation.
   - Update status to `Field verification required` with reviewer notes (persisted to SQLite audit log).
   - Click **Download PDF** (or visit **Evidence Centre**) to open the generated PDF dossier.
6. **Environmental Impact Monitoring (30s)**:
   - Navigate to **Environmental Monitoring** to inspect multi-month exposed sand, channel shift, and bank erosion indicator curves.
7. **Review-Gated Alerts (45s)**:
   - Navigate to **Alerts & Notifications**. Draft an alert from a synthetic detection, review its alert ID, district, coordinates, severity, risk, date and evidence link, then tick the confirmation box and approve.
   - Show that every delivery record is labelled **Demo notification – not sent**. No real SMS or email is dispatched in demo mode.
8. **Settings (30s)**:
   - Navigate to **Settings**. Change the operator profile, channel preferences, severity thresholds, monitored Tamil Nadu districts, and admin token field, then save and reset. Provider secrets are never stored here.
9. **About (20s)**:
   - Navigate to **About** to show the documented method, data provenance, verification workflow, objectives, limitations, and the absence of claimed government partnerships.
