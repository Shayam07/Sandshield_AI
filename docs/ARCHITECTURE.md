# System Architecture

## Overview
SandShield AI separates presentation, REST orchestration, geospatial/computer-vision engines, and relational persistence:

```
┌──────────────────────────────────────────────────────────┐
│ React 18 + TypeScript + Tailwind + Leaflet + Recharts   │
│  Overview · Surveillance Map · Satellite Analysis        │
│  Detection Reports · Mining Zones · Environmental · PDF  │
└───────────────────────────┬──────────────────────────────┘
                            │ REST / JSON / Multipart
┌───────────────────────────▼──────────────────────────────┐
│ FastAPI Application (backend/app/main.py & routes.py)    │
├──────────────────┬──────────────────┬────────────────────┤
│ BaselineCVChange │ PermissionService│ RiskEngine         │
│ Detector (OpenCV)│ (Shapely GeoJSON)│ (Weighted 0–100)   │
├──────────────────┴──────────────────┴────────────────────┤
│ PDF Evidence Generator (ReportLab) & Demo Seeder         │
├──────────────────────────────────────────────────────────┤
│ SQLAlchemy 2.0 ORM -> SQLite (or PostgreSQL/PostGIS)     │
└──────────────────────────────────────────────────────────┘
```

## Database Schema
- `river_stretches`: Monitored river centerline + corridor GeoJSON geometries and area metrics.
- `satellite_observations`: Multi-temporal image metadata, resolution, cloud cover, and file references.
- `mining_zones`: Synthetic demo or user-uploaded GeoJSON lease polygons.
- `detection_records`: Flagged change analyses, bounding boxes, risk breakdowns, permission results, and media paths.
- `inspection_logs`: Immutable audit trail of human reviewer status transitions.
- `environmental_metrics`: Time-series remote-sensing indicator snapshots per stretch.
