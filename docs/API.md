# API Documentation

Interactive OpenAPI/Swagger documentation is automatically served by FastAPI at `/docs` and ReDoc at `/redoc`.

## Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Service health and demo mode indicator |
| `GET` | `/api/overview` | Aggregated KPIs, risk/status distributions, recent detections, and logs (supports `river`, `district`, `risk_category`, `date_from`, `date_to`) |
| `GET` | `/api/rivers` | List monitored river stretches with GeoJSON geometries and counts |
| `GET` | `/api/observations` | List satellite observations (optional `river_stretch_id` filter) |
| `GET` | `/api/satellite/status` | Report whether live Sentinel-2 keys are loaded (never returns the secret) |
| `POST` | `/api/satellite/acquire` | Download a real Sentinel-2 L2A before/after pair for a river stretch and store both as observations |
| `POST` | `/api/analysis/compare` | Run baseline CV change detection on uploaded image pair (`before_image`, `after_image`) or demo IDs (`before_obs_id`, `after_obs_id`), permission check, and risk scoring |
| `GET` | `/api/mining-zones` | List loaded GeoJSON mining permission polygons |
| `POST` | `/api/mining-zones/upload` | Validate and persist uploaded `.geojson` / `.json` mining zone polygons |
| `POST` | `/api/mining-zones/check` | Run Shapely point-in-polygon and buffer overlap check for a coordinate |
| `GET` | `/api/detections` | Filterable list of detection reports (`river`, `risk_category`, `status`, `date_from`, `date_to`, `search`) |
| `GET` | `/api/detections/{id}` | Retrieve full detection dossier including inspection audit logs |
| `PATCH` | `/api/detections/{id}/status` | Transition verification status and append audit log entry |
| `POST` | `/api/detections/{id}/recalculate-risk` | Recalculate 0–100 explainable risk breakdown with custom factor weights |
| `GET` | `/api/evidence/{id}/pdf` | Generate and stream downloadable PDF evidence dossier |
| `GET` | `/api/environmental` | List multi-temporal remotely observed environmental indicators |
| `GET` | `/api/media/images/{filename}` | Serve validated local observation, overlay, and heatmap PNGs |
| `POST` | `/api/demo/reset` | Re-seed synthetic demonstration dataset cleanly |
