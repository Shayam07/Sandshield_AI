# Deployment Guide (Render + Vercel)

## 1. Backend Deployment (Render Web Service)
A ready-to-use `render.yaml` blueprint is included at the repository root.
- **Root Directory**: `backend`
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path**: `/health`
- **Environment Variables**:
  - `APP_ENV=production`
  - `DEMO_MODE=true`
  - `CORS_ORIGINS=https://<your-frontend-domain>.vercel.app`
  - `DATABASE_URL` (optional PostgreSQL connection string; defaults to local SQLite if omitted)
  - `STORAGE_DIR=./storage` (attach a persistent disk at `/opt/render/project/src/backend/storage` if persisting uploaded files across restarts)

## 2. Frontend Deployment (Vercel)
- **Root Directory**: `frontend`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variable**:
  - `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com`
- `frontend/vercel.json` is configured for SPA rewrites.

## Verification Checklist
1. Confirm `GET /health` returns `{"status": "healthy", "demo_mode": true}`.
2. Confirm `/api/overview` returns seeded demonstration records.
3. Verify CORS allows the deployed Vercel origin.
