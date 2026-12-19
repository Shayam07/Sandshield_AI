# SandShield AI — INNOVATHON 2026

> **"Protecting River Ecosystems Through Intelligent Geospatial Surveillance."**

SandShield AI is an environmental intelligence prototype designed to assist environmental authorities, mining and revenue departments, district administrations, and authorized field inspection teams in detecting, prioritizing, and documenting **potentially suspicious river sand extraction activity**.

> **Important Disclaimer:** *SandShield AI identifies potentially suspicious geospatial changes. Satellite-based detections do not independently establish illegal mining. All findings require verification by authorized personnel.*

---

## Key Capabilities

1. **Command Centre / Overview**: Real-time SQLite/PostgreSQL metrics on monitored river stretches, flagged changes, high-priority sites, pending human verifications, risk distribution chart, and map preview with river/district/risk/date filters.
2. **Interactive River Surveillance Map**: Leaflet geospatial map displaying monitored river stretches, corridor boundaries, GeoJSON mining permission zones, and risk-coded detection markers with layer toggles and search.
3. **Multi-Temporal Satellite Image Analysis**: Upload Before/After images (PNG/JPEG/TIFF) or select preloaded demonstration observations to run OpenCV phase-correlation alignment, illumination normalization, LAB + bare-sand spectral differencing, cloud/glint screening, and bounding-box region extraction.
4. **Mining Permission Verification**: Upload GeoJSON mining zones, inspect polygons on the map, and run Shapely point-in-polygon & buffer overlap checks (`Within an available approved boundary`, `Outside available approved boundaries`, `Boundary information unavailable`, `Requires manual verification`).
5. **Explainable Risk Assessment**: Transparent, configurable 0–100 weighted multi-factor scoring engine with interactive weight sliders, data-quality scores, and explicit uncertainty indicators.
6. **Detection Reports & Triage**: Full case management with verification statuses (`Newly detected`, `Under review`, `Field verification required`, `Verified by authorized reviewer`, `Closed`) and persistent audit history.
7. **Evidence Centre & PDF Generation**: Downloadable ReportLab PDF evidence dossiers containing Before/After/Overlay imagery, methodology, factor breakdown, permission comparison, limitations, and human-verification notice.
8. **Environmental Impact Monitoring**: Multi-month trajectories of remotely observed indicators (exposed sand area, channel shift, bank erosion index, turbidity proxy, riparian vegetation loss proxy).
9. **Demonstration Mode**: Self-contained demo dataset with synthetic multi-temporal river corridor imagery and synthetic permission polygons so judges can evaluate every workflow with zero external API keys.
10. **Live Sentinel-2 Acquisition (No Key Needed)**: Download a real Sentinel-2 L2A before/after pair for a monitored stretch from public AWS Open Data and run the same pipeline on it. Optional Copernicus Data Space keys let the provider render the image instead. See [docs/DATA_KEYS.md](docs/DATA_KEYS.md).
11. **Tamil Nadu Demo Scope**: All preloaded stretches, imagery, districts, indicators, permission polygons, and alerts are synthetic Tamil Nadu demonstration records — never verified incidents.
12. **Review-Gated Alerts**: Draft SMS/email alerts from detections, require explicit administrator approval, manage recipients, and inspect delivery history. Demo notifications are always labelled “Demo notification – not sent”; production providers are configured only through environment variables.
13. **Functional Settings & Factual About**: Persist operator profile, channel preferences, thresholds, Tamil Nadu region configuration, and save/reset actions; the About page documents the real method, data provenance, workflow, and limitations.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React-Leaflet / Leaflet, Recharts, Lucide Icons
- **Backend**: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0, SQLite (or PostgreSQL/PostGIS via `DATABASE_URL`)
- **Geospatial & CV**: OpenCV (`opencv-python-headless`), NumPy, Pillow, Shapely, Rasterio, ReportLab
- **Notifications**: Optional Twilio SMS / SMTP email adapters configured through environment variables; no provider credentials or government addresses are bundled

---

## Quick Start

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. See [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md) and [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) for detailed instructions.

Demo Mode needs no API keys. Live Sentinel-2 imagery also needs no key: the backend reads the public Copernicus Sentinel-2 L2A scenes on AWS. An optional Copernicus Data Space key makes the provider render the image instead — see [docs/DATA_KEYS.md](docs/DATA_KEYS.md).

---

## Documentation Index

- [Architecture Documentation](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Model & Detection Methodology](docs/MODEL_METHODOLOGY.md)
- [API Keys & Live Sentinel-2 Setup](docs/DATA_KEYS.md)
- [Dataset Provenance & Licensing](docs/DATASET.md)
- [Local Setup Guide](docs/LOCAL_SETUP.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Hackathon Demo Guide (3–5 Min)](docs/DEMO_GUIDE.md)
- [Known Limitations](docs/KNOWN_LIMITATIONS.md)
