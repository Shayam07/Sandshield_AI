# Known Limitations

1. **Baseline Computer Vision vs. Trained Deep Learning**:
   - The active detector (`BaselineCVChangeDetector`) uses deterministic OpenCV LAB differencing, bare-sand spectral proxies, and morphological filtering. No trained Siamese CNN / U-Net weights are bundled because labeled ground-truth river sand-mining imagery datasets are not included.
2. **Synthetic Demonstration Dataset**:
   - Preloaded imagery, river corridors, environmental indicator series, and mining boundary polygons are synthetic demonstration data. They validate the end-to-end engineering pipeline and should never be presented as verified real-world enforcement incidents.
3. **Natural River Dynamics**:
   - Seasonal water-level drawdown, monsoon sediment bar migration, and agricultural floodplain changes can create spectral shifts resembling exposed sand disturbance.
4. **Incomplete Permission Registries**:
   - A detection classified as `Outside available approved boundaries` only reflects comparison against GeoJSON polygons currently loaded in the system—it does not establish illegality on its own.
5. **Optional Live Satellite Acquisition**:
   - Public Copernicus Sentinel-2 L2A scenes on AWS Open Data can be read without credentials. Optional Copernicus Data Space credentials enable provider-side rendering. Google Earth Engine credentials are not required or bundled; operators may also upload their own imagery.
6. **Tile Availability Offline**:
   - Map vector overlays (stretches, zones, markers) render from the local backend, while basemap tiles require internet access to the Esri tile service. The map offers Esri World Imagery (satellite) and Esri Dark Gray Canvas, and needs no API key.
7. **Demo Notification Simulation**:
   - All seeded Tamil Nadu alerts and their delivery records are synthetic. Demo mode never calls SMS/email providers and labels every record `demo_not_sent` / “Demo notification – not sent”.
8. **Provider Acceptance Is Not Delivery Confirmation**:
   - In production, configured Twilio/SMTP adapters record provider acceptance only. Inbox or handset delivery and receipt by any authority are not verified by this prototype.
9. **Minimal Administration Model**:
   - There is no full authentication/role system. Notification management is gated by an optional `X-Admin-Token` header in production; demo mode intentionally permits local evaluation. Profile settings are operator preferences, not an identity provider.
