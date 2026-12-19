# API Documentation

Interactive OpenAPI/Swagger documentation is automatically served by FastAPI at `/docs` and ReDoc at `/redoc`.

## Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Service health and demo mode indicator |
| `POST` | `/api/auth/register` | Create a Reviewer account (roles: Reviewer, Field Officer, Analyst) and return a signed token |
| `POST` | `/api/auth/login` | Sign in with email and password and return a signed token |
| `GET` | `/api/overview` | Aggregated KPIs, risk/status distributions, recent detections, and logs (supports `river`, `district`, `risk_category`, `date_from`, `date_to`) |
| `GET` | `/api/rivers` | List monitored river stretches with GeoJSON geometries and counts |
| `GET` | `/api/observations` | List satellite observations (optional `river_stretch_id` filter) |
| `GET` | `/api/satellite/status` | Report whether live Sentinel-2 keys are loaded, plus `public_fallback` and `live_source` (never returns the secret) |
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
| `POST` | `/api/demo/reset` | Re-seed the synthetic Tamil Nadu demonstration dataset; live rows are kept |
| `GET` | `/api/settings` | Operator profile, channel preferences, Tamil Nadu region config, severity thresholds, and safe integration status |
| `PUT` | `/api/settings` | Validate and save settings |
| `POST` | `/api/settings/reset` | Restore Tamil Nadu defaults |
| `GET` | `/api/alerts/recipients` | List configured SMS/email recipients (masked in delivery history) |
| `POST` | `/api/alerts/recipients` | Add an SMS/E.164 or email recipient |
| `PATCH` | `/api/alerts/recipients/{id}` | Enable/disable or rename a recipient |
| `DELETE` | `/api/alerts/recipients/{id}` | Remove a recipient while preserving anonymized history |
| `GET` | `/api/alerts` | List alerts with approval status and delivery history |
| `POST` | `/api/alerts` | Draft an alert from a detection; always starts `pending_approval` |
| `POST` | `/api/alerts/{id}/approve` | Apply severity threshold/preferences, call configured providers, and record responses |
| `POST` | `/api/alerts/{id}/cancel` | Cancel a pending alert without notification |

## Accounts

`POST /api/auth/register` and `POST /api/auth/login` return a Bearer token. Send it as `Authorization: Bearer <token>` on write routes: status updates, risk recalculation, analysis save, satellite acquire, zone upload, and demo reset. In `DEMO_MODE=true` no token is needed. In production these routes return `401` without a valid token, and the account name is written to the audit log.

## Notification administration

`PUT /api/settings`, `POST /api/settings/reset`, and all `/api/alerts*` routes are admin-gated. In `DEMO_MODE=true` no token is required so the workflow can be evaluated locally. In production, set `NOTIFICATIONS_ADMIN_TOKEN` and send it in the `X-Admin-Token` header; without it these routes return `503`. An optional `X-Admin-Actor` header records the reviewer name.

Demo mode never calls a provider: every delivery record has `delivery_status="demo_not_sent"` and the text “Demo notification – not sent”. In production, Twilio/SMTP responses are recorded as `provider_accepted` or `failed`; provider acceptance is not verified delivery to a person or authority. Secrets are read only from environment variables and are never returned by the API.
