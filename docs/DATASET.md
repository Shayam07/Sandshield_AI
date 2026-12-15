# Dataset Documentation & Provenance

SandShield AI prioritizes transparency and never fabricates official government mining records or unverified satellite telemetry.

## 1. Demonstration Satellite Imagery
- **Source**: Deterministic synthetic RGB river-corridor imagery generated locally by `backend/app/services/demo_seed.py`.
- **Modeled Specification**: Modeled after Copernicus Sentinel-2 Level-2A optical RGB composites (10 m nominal ground sampling distance, 640×480 px scenes representing ~6.4 km × 4.8 km corridor tiles).
- **License**: Generated project assets (MIT/open demonstration sample).
- **Spatial Coverage**: Four demonstration river stretches in Tamil Nadu, India (Kaveri River / Erode, Kaveri River / Karur, Vaigai River / Madurai, Tamiraparani River / Tirunelveli) — explicitly labelled `SYNTHETIC DEMO`. These coordinates are plausible demo locations, not real incident reports.
- **Temporal Coverage**: Synthetic bi-temporal windows (January 2026 to March 2026) and multi-month indicator series (November 2025 to March 2026).
- **Limitations**: Synthetic imagery simulates channel geometry, sandbars, excavation scars, and haul tracks for offline/API-free demonstration. It does not depict live real-world extraction incidents.

## 1b. Live Sentinel-2 Imagery (Optional)
- **Source**: Copernicus Sentinel-2 Level-2A. No key needed by default: the backend reads the public scenes on AWS (bands B04/B03/B02). An optional Copernicus Data Space key switches to the Sentinel Hub Process API (see [DATA_KEYS.md](DATA_KEYS.md)).
- **License**: Copernicus Sentinel Data Terms. Free and open, with attribution to the European Union / ESA.
- **Product**: true colour (B04/B03/B02, gain 2.5), 512 × 512 px, least-cloudy scene per date window, 10 m nominal resolution.
- **Recorded metadata**: acquisition date, cloud cover percentage, scene id, request bounding box, and the requested date window. Stored observations from this source have `is_demo: false`.
- **Limitations**: cloud and haze can obscure the corridor; the scene date is the real acquisition date, not the requested window edge; a change still needs human review.

## 2. Demonstration Mining Permission Boundaries
- **Source**: Explicitly labelled **synthetic GeoJSON polygons** (`MZ-DEMO-*`) created solely to demonstrate point-in-polygon and buffer overlap verification.
- **License**: Project demonstration data; NOT derived from official state mining lease registries.
- **Limitations**: Real deployments must ingest verified GeoJSON/Shapefile lease boundaries from authorized state mining & geology departments.

## 3. Base Map Tiles
- **Source**: Esri World Imagery satellite tiles, or Esri Dark Gray Canvas (`© Esri, Maxar, Earthstar Geographics`). No API key is needed. The map has a Satellite / Dark switch.
- **License**: Open Data Commons Open Database License (ODbL) for OSM data.
- **Limitations**: Requires browser internet access to load map tiles; interactive GeoJSON overlays and coordinates continue functioning even when tile servers are unreachable.

## 4. Environmental Indicators
- **Source**: Remotely observed synthetic indicator series representing exposed sand area (ha), channel shift (m), bank erosion index (0–100), turbidity proxy, and riparian vegetation loss proxy (ha).
- **Limitations**: Explicitly labelled as remotely observed demonstration indicators rather than confirmed ground-truth ecological measurements.
