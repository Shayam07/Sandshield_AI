import React, { useEffect, useState } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import {
 Circle,
 CircleMarker,
 MapContainer,
 Polygon,
 Polyline,
 Popup,
 TileLayer,
 useMap,
} from 'react-leaflet';
import type { DetectionRecord, MapFocusTarget, MiningZone, RiverStretch } from '../types';
import { isValidMapCoordinates } from '../utils/mapFocus';

const DEFAULT_CENTER: [number, number] = [11.4, 78.6];
const DEFAULT_ZOOM = 7;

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
 focusTarget?: MapFocusTarget | null;
 onClearFocus?: () => void;
}

function MapController({
 center,
 zoom,
}: {
 center: [number, number];
 zoom: number;
}) {
 const map = useMap();
 useEffect(() => {
 map.flyTo(center, zoom, { duration: 0.7 });
 }, [center[0], center[1], zoom, map]);
 return null;
}

function riskColor(category: string): string {
 switch (category.toLowerCase()) {
 case 'critical':
 return '#c44b4b';
 case 'high':
 return '#d46a2c';
   case 'medium':
    return '#c48a1d';
  default:
    return '#3f8f6b';
 }
}

function toLatLngs(coords: number[][]): [number, number][] {
 return coords.map(([lng, lat]) => [lat, lng]);
}

function TargetDetails({ target, compact = false }: { target: MapFocusTarget; compact?: boolean }) {
 const riverOrLandmark = [target.river, target.landmark].filter(Boolean).join(' · ') || 'Not available';
 const risk =
 target.severity && typeof target.riskScore === 'number'
 ? `${target.severity.toUpperCase()} (${target.riskScore.toFixed(1)}/100)`
 : target.severity
 ? target.severity.toUpperCase()
 : 'Not available';

 return (
 <div className={compact ? 'text-[11px] space-y-1.5 min-w-[210px]' : 'text-xs space-y-2.5'}>
 <div>
 <div className="font-mono text-[#1f6a5a]">{target.label}</div>
 <div className="font-semibold text-[#142625]">{target.location}</div>
 </div>
 <div className="grid grid-cols-[auto,1fr] gap-x-2 gap-y-1">
 <span className="text-[#4b5f5d]">District</span>
 <span className="text-[#142625]">
 {target.district ? `${target.district}, Tamil Nadu` : 'Tamil Nadu'}
 </span>
 <span className="text-[#4b5f5d]">River / landmark</span>
 <span className="text-[#142625]">{riverOrLandmark}</span>
 <span className="text-[#4b5f5d]">Risk / severity</span>
 <span className="text-[#142625]">{risk}</span>
 <span className="text-[#4b5f5d]">Detection date</span>
 <span className="text-[#142625]">{target.detectionDate || 'Not available'}</span>
 <span className="text-[#4b5f5d]">Alert status</span>
 <span className="text-[#142625]">{target.alertStatus || 'Not available'}</span>
 </div>
 {target.note && <p className="text-[#4b5f5d] leading-relaxed">{target.note}</p>}
 </div>
 );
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
 focusTarget = null,
 onClearFocus,
}) => {
 const [basemap, setBasemap] = useState<'imagery' | 'dark'>('imagery');

 const targetCoords =
 focusTarget && isValidMapCoordinates(focusTarget.latitude, focusTarget.longitude)
 ? ([focusTarget.latitude, focusTarget.longitude] as [number, number])
 : null;
 const requestedCoords = targetCoords || focusCoords;
 const viewCoords =
 requestedCoords && isValidMapCoordinates(requestedCoords[0], requestedCoords[1])
 ? requestedCoords
 : DEFAULT_CENTER;
 const viewZoom = requestedCoords ? focusTarget?.zoom || focusZoom : DEFAULT_ZOOM;

 return (
 <div className={`relative w-full ${heightClass} rounded-md overflow-hidden border border-[#d7dfdc] bg-[#eef2f0] ${basemap === 'dark' ? 'map-dark' : ''}`}>
 <MapContainer center={viewCoords} zoom={viewZoom} className="w-full h-full z-10">
 {basemap === 'imagery' ? (
 <TileLayer
 attribution='Imagery &copy; <a href="https://s2maps.eu">Sentinel-2 cloudless</a> by EOX'
 url="https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"
 maxNativeZoom={14}
 maxZoom={18}
 />
 ) : (
 <TileLayer
 attribution='Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'
 url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
 maxNativeZoom={16}
 maxZoom={18}
 />
 )}
 <MapController center={viewCoords} zoom={viewZoom} />

 {showCorridors &&
 stretches.map((s) =>
 s.boundary_geojson?.coordinates?.[0] ? (
 <Polygon
 key={`corridor-${s.id}`}
 positions={toLatLngs(s.boundary_geojson.coordinates[0])}
 pathOptions={{
 color: '#2f7f77',
 weight: 1.5,
 dashArray: '4 4',
 fillColor: '#1f6a5a',
 fillOpacity: 0.08,
 }}
 >
 <Popup>
 <div className="text-xs space-y-1">
 <div className="font-semibold text-[#1f6a5a]">{s.name}</div>
 <div>Corridor Area: {s.monitored_area_sq_km} km² · {s.length_km} km</div>
 <div className="text-[#4b5f5d]">{s.district}, {s.state}{s.is_demo ? ' (DEMO)' : ''}</div>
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
 pathOptions={{ color: '#1f6a5a', weight: 3, opacity: 0.9 }}
 >
 <Popup>
 <div className="text-xs space-y-1">
 <div className="font-semibold text-[#1f6a5a]">{s.name}</div>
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
 const color = isExpired ? '#c48a1d' : '#6a8f5e';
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
 <div className="font-semibold text-[#1f6a5a]">{z.name}</div>
 <div>Code: {z.zone_code} · Status: {z.permit_status}</div>
 <div>Area: {z.area_ha} ha · River: {z.river_name}</div>
 <div className="text-[#4b5f5d]">{z.source_note}</div>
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
 <div className="font-semibold text-[#142625]">{d.location_name}</div>
 <div className="font-mono text-[#1f6a5a]">{d.detection_code}</div>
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

 {targetCoords && focusTarget && (
 <>
 <Circle
 center={targetCoords}
 radius={180}
 pathOptions={{
 color: '#142625',
 weight: 2,
 fillColor: riskColor(focusTarget.severity || 'low'),
 fillOpacity: 0.15,
 }}
 />
 <CircleMarker
 center={targetCoords}
 radius={12}
 pathOptions={{
 color: '#ffffff',
 weight: 3,
 fillColor: riskColor(focusTarget.severity || 'low'),
 fillOpacity: 1,
 }}
 >
 <Popup>
 <TargetDetails target={focusTarget} compact />
 </Popup>
 </CircleMarker>
 </>
 )}
 </MapContainer>

 {targetCoords && focusTarget && (
 <div className="absolute top-3 left-3 z-30 w-[min(320px,calc(100%-1.5rem))] max-h-[calc(100%-6rem)] overflow-y-auto rounded-md border border-[#d7dfdc] bg-white/95 backdrop-blur p-3 ">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#142625]">
 <MapPin className="w-3.5 h-3.5 text-[#1f6a5a]" /> Selected map record
 </div>
 {onClearFocus && (
 <button
 type="button"
 onClick={onClearFocus}
 className="inline-flex items-center gap-1 rounded-lg bg-[#f0f3f1] hover:bg-[#e6ecea] px-2 py-1 text-[10px] font-semibold text-[#1f3331]"
 >
 <ArrowLeft className="w-3 h-3" /> Back to Tamil Nadu overview
 </button>
 )}
 </div>
 <div className="mt-2 border-t border-[#d7dfdc] pt-2">
 <TargetDetails target={focusTarget} />
 </div>
 </div>
 )}

 {/* Basemap switch */}
 <div className="absolute top-3 right-3 z-20 flex rounded-lg overflow-hidden border border-[#c8d5d1] bg-white/95 backdrop-blur text-[11px]">
 <button
 type="button"
 onClick={() => setBasemap('imagery')}
 className={`px-2.5 py-1.5 ${basemap === 'imagery' ? 'bg-[#edf5f2] text-[#185447] font-medium' : 'text-[#4b5f5d] hover:text-[#1f3331]'}`}
 >
 Satellite
 </button>
 <button
 type="button"
 onClick={() => setBasemap('dark')}
 className={`px-2.5 py-1.5 ${basemap === 'dark' ? 'bg-[#edf5f2] text-[#185447] font-medium' : 'text-[#4b5f5d] hover:text-[#1f3331]'}`}
 >
 Dark
 </button>
 </div>

 {/* Map Legend */}
 <div className="absolute bottom-3 left-3 z-20 bg-white/95 backdrop-blur border border-[#d7dfdc] rounded-lg px-3 py-2 text-[11px] text-[#3f5250] space-y-1 pointer-events-none">
 <div className="font-semibold text-[#1f3331] mb-1">
 {stretches.some((s) => s.is_demo) || zones.some((z) => z.is_demo) ? 'Surveillance Layers (DEMO)' : 'Surveillance Layers'}
 </div>
 <div className="flex items-center gap-3 flex-wrap">
 <span className="inline-flex items-center gap-1.5">
                   <span className="w-3 h-0.5 bg-[#1f6a5a] inline-block" /> River Stretch
 </span>
 <span className="inline-flex items-center gap-1.5">
                   <span className="w-2.5 h-2.5 rounded-sm bg-[#6a8f5e]/25 border border-[#6a8f5e] inline-block" />{' '}
 {zones.some((z) => z.is_demo) ? 'Demo Lease' : 'Mining Lease'}
 </span>
 <span className="inline-flex items-center gap-1.5">
                   <span className="w-2.5 h-2.5 rounded-full bg-[#c44b4b] inline-block" /> Critical
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#d46a2c] inline-block" /> High
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3f8f6b] inline-block" /> Low
                </span>
 <span className="inline-flex items-center gap-1.5">
 <span className="w-2.5 h-2.5 rounded-full bg-[#c48a1d] inline-block" /> Medium
 </span>
 </div>
 </div>
 </div>
 );
};
