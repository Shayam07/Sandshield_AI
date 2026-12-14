# Hackathon Demo Guide (3–5 Minute Walkthrough)

This guided walkthrough demonstrates the complete SandShield AI workflow using preloaded demonstration data (no external API keys required).

1. **Overview Command Centre (30s)**:
   - Open the app (or click **Guided 3–5 Min Demo Tour** in the sidebar).
   - Point out the `DEMO MODE · Synthetic Dataset` badge and human-verification policy.
   - Show live SQLite-backed KPIs, Risk Distribution chart, and filter by River (`Son River`).
2. **Interactive River Surveillance Map (45s)**:
   - Navigate to **River Surveillance**.
   - Toggle layers (Stretches, Corridors, Mining Zones, Detections) and click **Koelwar North Bar Cluster (DEMO)** to inspect coordinates, risk tier, and change overlay preview.
3. **Live Satellite Change Detection (60s)**:
   - Navigate to **Satellite Analysis**.
   - Select **Son River — Bhojpur** T1 (`2026-01-12`) and T2 (`2026-03-18`), adjust sensitivity if desired, and click **Run Change Analysis**.
   - Inspect the 4-panel output (Before, Aligned After, Highlighted Bounding Regions, Difference Heatmap), alignment telemetry, and region breakdown table.
4. **Mining Permission Verification (45s)**:
   - Navigate to **Mining Zones**.
   - Click **Sample GeoJSON** to download a sample boundary file and upload it back, or run **Boundary Verification** on coordinates `25.579, 84.795` to demonstrate `Outside available approved boundaries` vs `Within an available approved boundary`.
5. **Explainable Risk, Status Triage & PDF Evidence (60s)**:
   - Navigate to **Detection Reports**.
   - Expand **Configure Scoring Weights** to show transparent 0–100 risk recalculation.
   - Update status to `Field verification required` with reviewer notes (persisted to SQLite audit log).
   - Click **Download PDF** (or visit **Evidence Centre**) to open the generated PDF dossier.
6. **Environmental Impact Monitoring (30s)**:
   - Navigate to **Environmental Monitoring** to inspect multi-month exposed sand, channel shift, and bank erosion indicator curves.
