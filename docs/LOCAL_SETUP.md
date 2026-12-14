# Local Setup Guide

## Prerequisites
- Python 3.11+
- Node.js 20+ and npm

## 1. Environment Configuration
Copy `.env.example` to `.env` in the repository root if you wish to customize settings. Default values run in self-contained Demo Mode with SQLite storage (`backend/storage/sandshield.db`).

## 2. Backend Setup
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
On first startup, the backend automatically creates SQLite tables, generates synthetic Sentinel-2-proxy river corridor PNGs, runs the Baseline CV detector on the demo scenes, and seeds the database.

Verify health: `http://localhost:8000/health`

## 2b. Live Sentinel-2 imagery (no key needed)
Demo Mode needs no keys, and live Sentinel-2 imagery needs no key either. The backend
reads the public Copernicus Sentinel-2 L2A scenes on AWS with the `rasterio` package
(installed by requirement 1). Check with `GET /api/satellite/status`: `configured: false`
and `live_source: aws-public-cog` is the normal, working state.

Optional: for server-side rendering by Copernicus, create a free OAuth client on the
Copernicus Data Space Ecosystem and set `SENTINEL_CLIENT_ID` and `SENTINEL_CLIENT_SECRET`
in `.env`. Steps: [DATA_KEYS.md](DATA_KEYS.md).

## 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` and `/health` to `http://127.0.0.1:8000`.

## 4. Running Backend Tests
```bash
cd backend
python -m pytest -v
```
