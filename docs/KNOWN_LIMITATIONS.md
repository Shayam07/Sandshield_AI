# Known Limitations

1. **Baseline Computer Vision vs. Trained Deep Learning**:
   - The active detector (`BaselineCVChangeDetector`) uses deterministic OpenCV LAB differencing, bare-sand spectral proxies, and morphological filtering. No trained Siamese CNN / U-Net weights are bundled because labeled ground-truth river sand-mining imagery datasets are not included.
2. **Synthetic Demonstration Dataset**:
   - Preloaded imagery, river corridors, environmental indicator series, and mining boundary polygons are synthetic demonstration data. They validate the end-to-end engineering pipeline and should never be presented as verified real-world enforcement incidents.
3. **Natural River Dynamics**:
   - Seasonal water-level drawdown, monsoon sediment bar migration, and agricultural floodplain changes can create spectral shifts resembling exposed sand disturbance.
4. **Incomplete Permission Registries**:
   - A detection classified as `Outside available approved boundaries` only reflects comparison against GeoJSON polygons currently loaded in the system—it does not establish illegality on its own.
5. **No Live Satellite API Ingestion**:
   - Copernicus Sentinel Hub and Google Earth Engine credentials are intentionally not required or bundled; operators upload imagery directly or rely on Demo Mode.
6. **Tile Availability Offline**:
   - Map vector overlays (stretches, zones, markers) render from the local backend, while basemap tiles require internet access to the Esri tile service. The map offers Esri World Imagery (satellite) and Esri Dark Gray Canvas, and needs no API key.
