# Live Sentinel-2 Data and API Keys

SandShield AI has two live data paths. Both use the same Copernicus Sentinel-2
Level-2A product. **No API key is needed for the default path.**

| Path | Key needed | How it works |
|---|---|---|
| Public data (default) | No | The backend searches the open Sentinel-2 STAC catalogue and reads the public Cloud-Optimized GeoTIFF bands on AWS. |
| Copernicus Data Space (optional) | Yes | Copernicus renders the true-colour image on its own server through the Process API. |

Demo Mode still works with no keys and no internet.

## 1. Default path: no key

Nothing to set up. Open the app → **Satellite Analysis** → **Live Sentinel-2**:

1. Pick a river stretch.
2. Set the earlier window (T1) and the recent window (T2).
3. Set the scene width in km and the maximum cloud cover.
4. Click **Fetch Sentinel-2 Pair**.
5. Click **Run Change Analysis**.

The backend does this for each window:

| Step | Endpoint |
|---|---|
| Find scene | `POST https://earth-search.aws.element84.com/v1/search` |
| Read image bands | `https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/...` |

It picks the least-cloudy scene, reads bands B04/B03/B02 (red, green, blue) for
your area, applies a 2%–98% contrast stretch, and saves a 512 × 512 PNG. Both
images are stored as observations with the real acquisition date and cloud cover,
marked `is_demo: false`.

The code is in `backend/app/services/sentinel_service.py`
(`fetch_true_colour_public`). It needs the `rasterio` package. It is in
`backend/requirements.txt`.

## 2. Optional path: Copernicus Data Space key

Use this if you want the image rendered by Copernicus, or if AWS blocks your
network.

1. Open https://dataspace.copernicus.eu/ and make a free account. You must confirm
   your email address.
2. Go to **Sentinel Hub** → **OAuth clients**.
3. Click **Create new OAuth client**. Name it, for example, `sandshield-ai`.
4. Copy the **client id** and **client secret**. The secret is shown only once.
5. Copy `.env.example` to `.env` in the project root and set:

```
SENTINEL_CLIENT_ID=your-client-id
SENTINEL_CLIENT_SECRET=your-client-secret
```

Do not commit `.env`. It is already in `.gitignore`.

6. Restart the backend:

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

## 3. Check the connection

```bash
curl http://localhost:8000/api/satellite/status
```

- `"configured": false` and `"live_source": "aws-public-cog"`: the default path is
  active. Live imagery works.
- `"configured": true` and `"live_source": "copernicus-process-api"`: the optional
  key is loaded.

The endpoint never returns the secret.

With a key, the backend calls:

| Step | Endpoint |
|---|---|
| Token | `POST https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token` |
| Find scene | `POST https://sh.dataspace.copernicus.eu/api/v1/catalog/1.0.0/search` |
| Download image | `POST https://sh.dataspace.copernicus.eu/process/v1` |

## 4. Limits to tell reviewers

- True-colour imagery only. No trained classifier and no atmospheric model of our own.
- Cloud and haze can hide the river corridor. A high cloud limit admits lower-quality scenes.
- No scene covers every date. If no scene has cloud below your limit, the backend
  returns an error and the app asks you to widen the window.
- A downloaded scene is a dated observation, not proof of illegal extraction.

## 5. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `No Sentinel-2 scene with cloud cover under ...` | No scene in that window under the cloud limit | Widen the dates or raise the cloud limit |
| `Could not reach the public Sentinel-2 catalogue` | Network or proxy blocks the AWS catalogue | Use the optional Copernicus key, or check the network |
| `Reading live satellite images needs the 'rasterio' package` | Package not installed | `pip install -r backend/requirements.txt` |
| `HTTP 401` (with key) | Wrong client id/secret, or the client has no Sentinel Hub access | Make a new OAuth client and copy both values again |
| `HTTP 403` (with key) | The client cannot use the Process API | Check the client scopes in the dashboard |
| `HTTP 429` (with key) | Request quota reached | Wait, or fetch fewer pairs |
| Status stays `configured: false` after you add keys | `.env` not read | Put `.env` in the project root and restart the backend |
