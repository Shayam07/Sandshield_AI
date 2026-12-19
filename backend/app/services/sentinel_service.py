"""Sentinel-2 L2A data access for SandShield AI.

Two live paths, same satellite data:

1. Public path (default, no key). Sentinel-2 L2A scenes are open data on AWS.
   The catalog is searched with the Element 84 Earth Search STAC API
   (https://earth-search.aws.element84.com/v1) and the true-colour image is read
   straight from the public Cloud-Optimized GeoTIFF (COG) files with rasterio.
   This needs no account and no API key.

2. Copernicus Data Space path (optional, with key). If SENTINEL_CLIENT_ID and
   SENTINEL_CLIENT_SECRET are set, the Process API renders the image on the
   server side. Create OAuth keys at https://dataspace.copernicus.eu/ (see
   docs/DATA_KEYS.md).

This module never invents imagery. If no scene exists or the provider fails it
raises a clear error so the interface can show the limitation.
"""

import io
import math
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import settings

TRUE_COLOUR_EVALSCRIPT = """//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B02", "B03", "B04"] }],
    output: { bands: 3, sampleType: "UINT8" }
  };
}
function evaluatePixel(sample) {
  return [2.5 * sample.B04, 2.5 * sample.B03, 2.5 * sample.B02];
}"""

SENSOR_LABEL = "Sentinel-2 L2A (Copernicus)"
DATA_SOURCE_LABEL = "Copernicus Data Space Ecosystem — Sentinel-2 L2A true colour (Process API)"
RESOLUTION_M = 10.0

# Public, key-free access to the same Sentinel-2 L2A product.
PUBLIC_STAC_URL = "https://earth-search.aws.element84.com/v1/search"
PUBLIC_SENSOR_LABEL = "Sentinel-2 L2A (Copernicus, AWS Open Data)"
PUBLIC_DATA_SOURCE_LABEL = (
    "Copernicus Sentinel-2 L2A — AWS Open Data COG mirror (true colour, no key)"
)
PUBLIC_PROVIDER_LABEL = "Copernicus Sentinel-2 L2A via AWS Open Data (no key needed)"


class SentinelNotConfigured(RuntimeError):
    """Credentials for the Copernicus Data Space Ecosystem are missing."""


class SentinelFetchError(RuntimeError):
    """The upstream satellite service refused or failed the request."""


_token_cache: Dict[str, Any] = {"token": None, "expires_at": 0.0}


def is_configured() -> bool:
    """True when optional Copernicus Data Space credentials are set."""
    return settings.sentinel_configured


def credential_status() -> Dict[str, Any]:
    missing: List[str] = []
    if not settings.sentinel_client_id:
        missing.append("SENTINEL_CLIENT_ID")
    if not settings.sentinel_client_secret:
        missing.append("SENTINEL_CLIENT_SECRET")
    return {
        "configured": not missing,
        "provider": (
            "Copernicus Data Space Ecosystem (Sentinel-2 L2A)"
            if not missing
            else PUBLIC_PROVIDER_LABEL
        ),
        "missing_env": missing,
        "setup_url": settings.SENTINEL_SETUP_URL,
        "token_url": settings.SENTINEL_TOKEN_URL,
        "max_cloud_pct": settings.SENTINEL_MAX_CLOUD_PCT,
        # Live acquisition works with no key through the public data mirror.
        "public_fallback": True,
        "live_source": "copernicus-process-api" if not missing else "aws-public-cog",
    }


def _get_token(force_refresh: bool = False) -> str:
    if not is_configured():
        raise SentinelNotConfigured(
            "Sentinel-2 credentials are not set. Add SENTINEL_CLIENT_ID and "
            "SENTINEL_CLIENT_SECRET to .env, then restart the backend."
        )

    now = time.time()
    cached = _token_cache.get("token")
    if cached and not force_refresh and now < float(_token_cache.get("expires_at", 0.0)):
        return str(cached)

    try:
        response = httpx.post(
            settings.SENTINEL_TOKEN_URL,
            data={
                "grant_type": "client_credentials",
                "client_id": settings.sentinel_client_id,
                "client_secret": settings.sentinel_client_secret,
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            timeout=settings.SENTINEL_TIMEOUT_S,
        )
    except httpx.HTTPError as exc:
        raise SentinelFetchError(f"Could not reach the Copernicus identity service: {exc}") from exc

    if response.status_code == 401:
        raise SentinelFetchError(
            "Copernicus rejected the credentials (HTTP 401). Check that the client id and "
            "secret belong to an OAuth client with Sentinel Hub API access."
        )
    if response.status_code >= 400:
        raise SentinelFetchError(
            f"Copernicus token request failed (HTTP {response.status_code}): {response.text[:300]}"
        )

    try:
        payload = response.json()
    except ValueError as exc:
        raise SentinelFetchError("Copernicus identity service returned a non-JSON token response.") from exc

    token = payload.get("access_token")
    if not token:
        raise SentinelFetchError("Copernicus token response did not contain an access token.")

    expires_in = float(payload.get("expires_in", 3600))
    _token_cache["token"] = token
    _token_cache["expires_at"] = now + max(30.0, expires_in - 60.0)
    return str(token)


def bbox_from_center(latitude: float, longitude: float, size_km: float) -> List[float]:
    """Square WGS84 bbox (minx, miny, maxx, maxy) around a centre point."""
    half_km = max(0.5, size_km) / 2.0
    d_lat = half_km / 111.32
    cos_lat = max(0.05, abs(math.cos(math.radians(latitude))))
    d_lng = half_km / (111.32 * cos_lat)
    return [
        round(longitude - d_lng, 6),
        round(latitude - d_lat, 6),
        round(longitude + d_lng, 6),
        round(latitude + d_lat, 6),
    ]


# ---------------------------------------------------------------------------
# Path 1: public AWS Open Data (no key)
# ---------------------------------------------------------------------------


def _public_search(
    bbox: List[float], date_from: str, date_to: str, max_cloud: float
) -> Optional[Dict[str, Any]]:
    """Find the least-cloudy public Sentinel-2 L2A scene over the bbox and window."""
    body = {
        "collections": ["sentinel-2-l2a"],
        "bbox": bbox,
        "datetime": f"{date_from}T00:00:00Z/{date_to}T23:59:59Z",
        "limit": 10,
        "query": {"eo:cloud_cover": {"lt": max_cloud}},
        "sortby": [{"field": "properties.eo:cloud_cover", "direction": "asc"}],
    }
    try:
        response = httpx.post(PUBLIC_STAC_URL, json=body, timeout=settings.SENTINEL_TIMEOUT_S)
    except httpx.HTTPError as exc:
        raise SentinelFetchError(
            f"Could not reach the public Sentinel-2 catalogue: {exc}"
        ) from exc

    if response.status_code >= 400:
        raise SentinelFetchError(
            f"Public Sentinel-2 catalogue search failed (HTTP {response.status_code})."
        )

    try:
        features = response.json().get("features") or []
    except ValueError as exc:
        raise SentinelFetchError("Public Sentinel-2 catalogue returned a non-JSON answer.") from exc

    return features[0] if features else None


def _read_band_window(href: str, bbox: List[float], width: int, height: int):
    """Read one reflectance band window from a public COG over HTTPS."""
    try:
        import rasterio
        from rasterio.enums import Resampling
        from rasterio.warp import transform_bounds
        from rasterio.windows import from_bounds
    except ImportError as exc:  # pragma: no cover - dependency guard
        raise SentinelFetchError(
            "Reading live satellite images needs the 'rasterio' package. "
            "Run: pip install -r backend/requirements.txt"
        ) from exc

    try:
        with rasterio.open(href) as dataset:
            if dataset.crs is None:
                raise SentinelFetchError("The public Sentinel-2 scene has no coordinate system.")
            left, bottom, right, top = transform_bounds("EPSG:4326", dataset.crs, *bbox)
            window = from_bounds(left, bottom, right, top, transform=dataset.transform)
            data = dataset.read(
                1,
                window=window,
                out_shape=(height, width),
                resampling=Resampling.bilinear,
                boundless=True,
                fill_value=0,
            )
    except SentinelFetchError:
        raise
    except Exception as exc:
        raise SentinelFetchError(
            f"Could not read a Sentinel-2 band from the public COG file: {type(exc).__name__}. "
            "The network may be down or the file may be unavailable."
        ) from exc
    return data.astype("float32")


def _stretch_rgb_to_uint8(red, green, blue):
    """Joint percentile stretch (2%-98%) for RGB so colour balance is equal across bands."""
    import numpy as np

    stack = np.stack([red, green, blue], axis=-1)
    valid = stack[stack > 0]
    if valid.size < 50:
        return np.zeros(stack.shape, dtype="uint8")
    low, high = np.percentile(valid, [2.0, 98.0])
    if high <= low:
        low, high = float(valid.min()), float(valid.max())
    if high <= low:
        return np.zeros(stack.shape, dtype="uint8")
    scaled = (stack - low) / (high - low) * 255.0
    return np.clip(scaled, 0, 255).astype("uint8")


def fetch_true_colour_public(
    bbox: List[float],
    date_from: str,
    date_to: str,
    width: int = 512,
    height: int = 512,
    max_cloud: Optional[float] = None,
) -> Tuple[bytes, Dict[str, Any]]:
    """True-colour PNG from public Sentinel-2 L2A COGs. No API key needed."""
    import numpy as np
    from PIL import Image

    cloud_limit = settings.SENTINEL_MAX_CLOUD_PCT if max_cloud is None else float(max_cloud)
    item = _public_search(bbox, date_from, date_to, cloud_limit)
    if item is None:
        raise SentinelFetchError(
            f"No Sentinel-2 scene with cloud cover under {cloud_limit:.0f}% covers this area "
            f"between {date_from} and {date_to}. Widen the date range or raise the cloud limit."
        )

    assets = item.get("assets") or {}
    hrefs = []
    for key in ("red", "green", "blue"):
        href = (assets.get(key) or {}).get("href")
        if not href:
            raise SentinelFetchError(
                f"The public Sentinel-2 scene {item.get('id')} has no '{key}' band file."
            )
        hrefs.append(href)

    red = _read_band_window(hrefs[0], bbox, width, height)
    green = _read_band_window(hrefs[1], bbox, width, height)
    blue = _read_band_window(hrefs[2], bbox, width, height)

    rgb = _stretch_rgb_to_uint8(red, green, blue)
    if int(rgb.max()) == 0:
        raise SentinelFetchError(
            "The selected area has no usable reflectance in this scene. Move the stretch "
            "or pick another date window."
        )

    buffer = io.BytesIO()
    Image.fromarray(rgb, mode="RGB").save(buffer, format="PNG")
    png_bytes = buffer.getvalue()

    props = item.get("properties") or {}
    acquisition_date = str(props.get("datetime") or date_to)[:10]
    cloud_pct = props.get("eo:cloud_cover")
    meta = {
        "scene_id": item.get("id"),
        "acquisition_date": acquisition_date,
        "cloud_cover_pct": round(float(cloud_pct), 1) if cloud_pct is not None else 0.0,
        "bbox": bbox,
        "time_from": f"{date_from}T00:00:00Z",
        "time_to": f"{date_to}T23:59:59Z",
        "max_cloud_pct": cloud_limit,
        "scene_found_by_catalog": True,
        "provider": PUBLIC_PROVIDER_LABEL,
        "sensor": PUBLIC_SENSOR_LABEL,
        "data_source": PUBLIC_DATA_SOURCE_LABEL,
    }
    return png_bytes, meta


# ---------------------------------------------------------------------------
# Path 2: Copernicus Data Space Process API (optional key)
# ---------------------------------------------------------------------------


def _catalog_search(
    bbox: List[float], date_from: str, date_to: str, max_cloud: float
) -> Optional[Dict[str, Any]]:
    """Find the least-cloudy Sentinel-2 L2A scene over the bbox and window."""
    body = {
        "collections": ["sentinel-2-l2a"],
        "datetime": f"{date_from}T00:00:00Z/{date_to}T23:59:59Z",
        "bbox": bbox,
        "limit": 5,
        "filter": {
            "op": "lte",
            "args": [{"property": "eo:cloud_cover"}, max_cloud],
        },
        "sortby": [{"field": "properties.eo:cloud_cover", "direction": "asc"}],
    }
    try:
        response = httpx.post(
            settings.SENTINEL_CATALOG_URL,
            json=body,
            headers={
                "Authorization": f"Bearer {_get_token()}",
                "Content-Type": "application/json",
            },
            timeout=settings.SENTINEL_TIMEOUT_S,
        )
    except httpx.HTTPError:
        return None

    if response.status_code >= 400:
        return None

    try:
        features = response.json().get("features") or []
    except ValueError:
        return None

    if not features:
        return None

    best = features[0]
    props = best.get("properties") or {}
    return {
        "scene_id": best.get("id"),
        "acquisition_date": str(props.get("datetime") or "")[:10],
        "cloud_cover_pct": float(props.get("eo:cloud_cover") or 0.0),
    }


def _fetch_true_colour_copernicus(
    bbox: List[float],
    date_from: str,
    date_to: str,
    width: int,
    height: int,
    max_cloud: Optional[float],
) -> Tuple[bytes, Dict[str, Any]]:
    cloud_limit = settings.SENTINEL_MAX_CLOUD_PCT if max_cloud is None else float(max_cloud)
    scene = _catalog_search(bbox, date_from, date_to, cloud_limit)

    # If a scene was found, request exactly that acquisition day so the image and
    # the recorded date stay consistent.
    time_from = f"{scene['acquisition_date']}T00:00:00Z" if scene else f"{date_from}T00:00:00Z"
    time_to = f"{scene['acquisition_date']}T23:59:59Z" if scene else f"{date_to}T23:59:59Z"

    body = {
        "input": {
            "bounds": {
                "bbox": bbox,
                "properties": {"crs": "http://www.opengis.net/def/crs/OGC/1.3/CRS84"},
            },
            "data": [
                {
                    "type": "sentinel-2-l2a",
                    "dataFilter": {
                        "timeRange": {"from": time_from, "to": time_to},
                        "maxCloudCoverage": cloud_limit,
                        "mosaickingOrder": "leastCC",
                    },
                }
            ],
        },
        "output": {
            "width": width,
            "height": height,
            "responses": [{"identifier": "default", "format": {"type": "image/png"}}],
        },
        "evalscript": TRUE_COLOUR_EVALSCRIPT,
    }

    try:
        response = httpx.post(
            settings.SENTINEL_PROCESS_URL,
            json=body,
            headers={
                "Authorization": f"Bearer {_get_token()}",
                "Content-Type": "application/json",
                "Accept": "image/png",
            },
            timeout=settings.SENTINEL_TIMEOUT_S,
        )
    except httpx.HTTPError as exc:
        raise SentinelFetchError(f"Could not reach the Sentinel-2 Process API: {exc}") from exc

    if response.status_code >= 400:
        try:
            detail = response.json().get("error", {}).get("message") or response.text[:300]
        except ValueError:
            detail = response.text[:300]
        raise SentinelFetchError(
            f"Sentinel-2 request failed (HTTP {response.status_code}): {detail}"
        )

    content_type = response.headers.get("content-type", "")
    if not content_type.startswith("image/") or len(response.content) < 1000:
        raise SentinelFetchError(
            "Sentinel-2 returned no usable image for this window. Widen the date range "
            "or increase the maximum cloud cover."
        )

    meta = {
        "scene_id": scene["scene_id"] if scene else None,
        "acquisition_date": scene["acquisition_date"] if scene else date_to,
        "cloud_cover_pct": round(scene["cloud_cover_pct"], 1) if scene else 0.0,
        "bbox": bbox,
        "time_from": time_from,
        "time_to": time_to,
        "max_cloud_pct": cloud_limit,
        "scene_found_by_catalog": scene is not None,
        "provider": "Copernicus Data Space Ecosystem (Sentinel-2 L2A)",
        "sensor": SENSOR_LABEL,
        "data_source": DATA_SOURCE_LABEL,
    }
    return response.content, meta


def fetch_true_colour(
    bbox: List[float],
    date_from: str,
    date_to: str,
    width: int = 512,
    height: int = 512,
    max_cloud: Optional[float] = None,
) -> Tuple[bytes, Dict[str, Any]]:
    """Return (PNG bytes, metadata) for a Sentinel-2 L2A true-colour view.

    Uses the Copernicus Process API when keys are set, otherwise the public
    AWS Open Data mirror. Both return real Sentinel-2 L2A pixels.
    """
    if is_configured():
        return _fetch_true_colour_copernicus(
            bbox, date_from, date_to, width, height, max_cloud
        )
    return fetch_true_colour_public(bbox, date_from, date_to, width, height, max_cloud)
