import React, { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Polygon, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import type { DetectionRecord, MiningZone, RiverStretch } from '../types';

interface SurveillanceMapProps {
  stretches: RiverStretch[];
  zones: MiningZone[];
  detections: DetectionRecord[];
  selectedDetectionId?: number | null;
  onSelectDetection?: (det: DetectionRecord) => void;
  showStretches?: boolean;
  showCorridors?: boolean;
  showZones?: boolean;
  showDetections?: boolean;
  heightClass?: string;
  focusCoords?: [number, number] | null;
  focusZoom?: number;
}

function MapController({ center, zoom }: { center?: [number, number] | null; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, zoom || 12, { duration: 0.7 });
    }
  }, [center, zoom, map]);
  return null;
}

function riskColor(category: string): string {
  switch (category.toLowerCase()) {
    case 'critical':
      return '#f43f5e';
    case 'high':
      return '#fb923c';
    case 'medium':
      return '#fbbf24';
    default:
      return '#34d399';
  }
}

function toLatLngs(coords: number[][]): [number, number][] {
  return coords.map(([lng, lat]) => [lat, lng]);
}

export const SurveillanceMap: React.FC<SurveillanceMapProps> = ({
  stretches,
  zones,
  detections,
  selectedDetectionId,
  onSelectDetection,
  showStretches = true,
  showCorridors = true,
  showZones = true,
  showDetections = true,
  heightClass = 'h-[480px]',
  focusCoords = null,
  focusZoom = 12,
}) => {
  const defaultCenter: [number, number] = focusCoords || [25.8, 80.2];
  const [basemap, setBasemap] = useState<'imagery' | 'dark'>('imagery');

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-800 bg-[#07111f]`}>
      <MapContainer center={defaultCenter} zoom={focusCoords ? focusZoom : 5} className="w-full h-full z-10">
        {basemap === 'imagery' ? (
          <TileLayer
            attribution='Imagery &copy; <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={18}
          />
        ) : (
          <>
            <TileLayer
              attribution='&copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, OpenStreetMap contributors'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
              maxZoom={16}
            />
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
              maxZoom={16}
            />
          </>
        )}
        <MapController center={focusCoords} zoom={focusZoom} />

        {showCorridors &&
          stretches.map((s) =>
            s.boundary_geojson?.coordinates?.[0] ? (
              <Polygon
                key={`corridor-${s.id}`}
                positions={toLatLngs(s.boundary_geojson.coordinates[0])}
                pathOptions={{
                  color: '#0e7490',
                  weight: 1.5,
                  dashArray: '4 4',
                  fillColor: '#06b6d4',
                  fillOpacity: 0.08,
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <div className="font-semibold text-cyan-300">{s.name}</div>
                    <div>Corridor Area: {s.monitored_area_sq_km} km² · {s.length_km} km</div>
                    <div className="text-slate-400">{s.district}, {s.state} (DEMO)</div>
                  </div>
                </Popup>
              </Polygon>
            ) : null
          )}

        {showStretches &&
          stretches.map((s) => (
            <Polyline
              key={`stretch-${s.id}`}
              positions={toLatLngs(s.geometry_geojson.coordinates)}
              pathOptions={{ color: '#22d3ee', weight: 3.5, opacity: 0.85 }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <div className="font-semibold text-cyan-300">{s.name}</div>
                  <div>Code: {s.code}</div>
                  <div>Detections: {s.detection_count} ({s.high_priority_count} high/critical)</div>
                </div>
              </Popup>
            </Polyline>
          ))}

        {showZones &&
          zones.map((z) => {
            const rings =
              z.geometry_geojson.type === 'Polygon'
                ? [z.geometry_geojson.coordinates[0]]
                : z.geometry_geojson.coordinates.map((p: number[][][]) => p[0]);
            const isExpired = z.permit_status.includes('expired') || z.permit_status.includes('suspended');
            const color = isExpired ? '#f59e0b' : '#10b981';
            return rings.map((ring: number[][], i: number) => (
              <Polygon
                key={`zone-${z.id}-${i}`}
                positions={toLatLngs(ring)}
                pathOptions={{
                  color,
                  weight: 2,
                  fillColor: color,
                  fillOpacity: 0.2,
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <div className="font-semibold text-emerald-300">{z.name}</div>
                    <div>Code: {z.zone_code} · Status: {z.permit_status}</div>
                    <div>Area: {z.area_ha} ha · River: {z.river_name}</div>
                    <div className="text-slate-400">{z.source_note}</div>
                  </div>
                </Popup>
              </Polygon>
            ));
          })}

        {showDetections &&
          detections.map((d) => {
            const selected = d.id === selectedDetectionId;
            const col = riskColor(d.risk_category);
            return (
              <CircleMarker
                key={`det-${d.id}`}
                center={[d.latitude, d.longitude]}
                radius={selected ? 11 : 8}
                pathOptions={{
                  color: selected ? '#ffffff' : col,
                  weight: selected ? 2.5 : 1.5,
                  fillColor: col,
                  fillOpacity: 0.85,
                }}
                eventHandlers={{
                  click: () => onSelectDetection?.(d),
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[190px]">
                    <div className="font-semibold text-slate-100">{d.location_name}</div>
                    <div className="font-mono text-cyan-300">{d.detection_code}</div>
                    <div>
                      Risk: <strong className="uppercase">{d.risk_category}</strong> ({d.risk_score.toFixed(1)}/100)
                    </div>
                    <div>Status: {d.inspection_status}</div>
                    <div>Permission: {d.permission_status}</div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
      </MapContainer>

      {/* Basemap switch */}
      <div className="absolute top-3 right-3 z-20 flex rounded-lg overflow-hidden border border-slate-700 bg-[#08101e]/90 backdrop-blur text-[11px]">
        <button
          type="button"
          onClick={() => setBasemap('imagery')}
          className={`px-2.5 py-1.5 ${basemap === 'imagery' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Satellite
        </button>
        <button
          type="button"
          onClick={() => setBasemap('dark')}
          className={`px-2.5 py-1.5 ${basemap === 'dark' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Dark
        </button>
      </div>

      {/* Map Legend */}
      <div className="absolute bottom-3 left-3 z-20 bg-[#08101e]/90 backdrop-blur border border-slate-700/80 rounded-lg px-3 py-2 text-[11px] text-slate-300 space-y-1 pointer-events-none">
        <div className="font-semibold text-slate-200 mb-1">Surveillance Layers (DEMO)</div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-cyan-400 inline-block" /> River Stretch
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/50 border border-emerald-400 inline-block" /> Demo Lease
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Critical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-400 inline-block" /> High
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Medium
          </span>
        </div>
      </div>
    </div>
  );
};
