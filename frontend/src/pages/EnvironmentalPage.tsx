import React, { useEffect, useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import {
 Area,
 AreaChart,
 CartesianGrid,
 Legend,
 Line,
 LineChart,
 ResponsiveContainer,
 Tooltip,
 XAxis,
 YAxis,
} from 'recharts';
import { api } from '../api/client';
import { MapFocusButton } from '../components/MapFocusButton';
import type { EnvironmentalMetric, MapFocusTarget, RiverStretch } from '../types';
import { mapTargetFromRiverStretch } from '../utils/mapFocus';

interface EnvironmentalPageProps {
 onViewOnMap: (target: MapFocusTarget) => void;
}

export const EnvironmentalPage: React.FC<EnvironmentalPageProps> = ({ onViewOnMap }) => {
 const [stretches, setStretches] = useState<RiverStretch[]>([]);
 const [metrics, setMetrics] = useState<EnvironmentalMetric[]>([]);
 const [selectedStretchId, setSelectedStretchId] = useState<number | ''>('');

 useEffect(() => {
 Promise.all([api.getRivers(), api.getEnvironmentalMetrics()]).then(([rv, mt]) => {
 setStretches(rv);
 setMetrics(mt);
 if (rv.length > 0) {
 setSelectedStretchId(rv[0].id);
 }
 });
 }, []);

 const filtered = useMemo(() => {
 if (!selectedStretchId) return metrics;
 return metrics.filter((m) => m.river_stretch_id === selectedStretchId);
 }, [metrics, selectedStretchId]);

 const latest = filtered[filtered.length - 1];
 const earliest = filtered[0];
 const selectedStretch = stretches.find((s) => s.id === selectedStretchId);

 return (
 <div className="space-y-6">
 <div className="rounded-md bg-[#edf5f2] border border-[#b9d5ce] p-4 flex items-start gap-3 text-xs text-[#185447]">
 <Info className="w-5 h-5 text-[#1f6a5a] shrink-0 mt-0.5" />
 <div>
 <strong className="text-[#1f6a5a]">Remotely Observed Indicators Notice:</strong> No ground-truth ecological
 survey data is bundled in this prototype. All trends below are labelled as{' '}
 <strong>remotely observed demonstration indicators</strong> (derived spectral/morphological proxies) rather than
 confirmed ecological damage measurements.
 </div>
 </div>

 {/* Stretch Selector */}
 <div className="rounded-md bg-white border border-[#d7dfdc] p-4 flex flex-wrap items-center justify-between gap-4">
 <div>
 <h2 className="text-sm font-semibold text-[#142625]">River Corridor Environmental Indicators</h2>
 <p className="text-xs text-[#4b5f5d]">Multi-month remote-sensing indicator trajectories per monitored stretch.</p>
 </div>
 <div className="flex flex-wrap items-center gap-2">
 <select
 value={selectedStretchId}
 onChange={(e) => setSelectedStretchId(Number(e.target.value))}
 className="rounded-lg bg-[#f6f7f5] border border-[#c8d5d1] px-3 py-2 text-xs text-[#142625] min-w-[260px]"
 >
 {stretches.map((s) => (
 <option key={s.id} value={s.id}>
 {s.name}
 </option>
 ))}
 </select>
 <MapFocusButton
 target={selectedStretch ? mapTargetFromRiverStretch(selectedStretch) : null}
 onViewOnMap={onViewOnMap}
 label="Locate corridor"
 />
 </div>
 </div>

 {/* Summary KPIs */}
 {latest && earliest && (
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="text-xs text-[#4b5f5d]">Exposed Sand Area (Latest Proxy)</div>
 <div className="text-2xl font-bold font-mono text-[#9a6708] mt-1">{latest.exposed_sand_ha} ha</div>
 <div className="text-[11px] text-[#4b5f5d] mt-1">
 {(latest.exposed_sand_ha - earliest.exposed_sand_ha >= 0 ? '+' : '') +
 (latest.exposed_sand_ha - earliest.exposed_sand_ha).toFixed(1)}{' '}
 ha since {earliest.observation_date}
 </div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="text-xs text-[#4b5f5d]">Estimated Channel Shift</div>
 <div className="text-2xl font-bold font-mono text-[#1f6a5a] mt-1">{latest.channel_shift_m} m</div>
 <div className="text-[11px] text-[#4b5f5d] mt-1">Remotely observed thalweg offset</div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="text-xs text-[#4b5f5d]">Bank Erosion Indicator</div>
 <div className="text-2xl font-bold font-mono text-[#b84a4a] mt-1">{latest.bank_erosion_index} / 100</div>
 <div className="text-[11px] text-[#4b5f5d] mt-1">Relative shoreline retreat index</div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <div className="text-xs text-[#4b5f5d]">Riparian Vegetation Loss Proxy</div>
 <div className="text-2xl font-bold font-mono text-[#1f6a5a] mt-1">{latest.vegetation_loss_ha} ha</div>
 <div className="text-[11px] text-[#4b5f5d] mt-1">Cumulative observed NDVI proxy drop</div>
 </div>
 </div>
 )}

 {/* Charts */}
 <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
 <div className="rounded-md bg-white border border-[#d7dfdc] p-4 space-y-2">
 <h3 className="text-sm font-semibold text-[#142625]">Exposed Sand Area & Vegetation Loss Trend (ha)</h3>
 <p className="text-xs text-[#4b5f5d]">Remotely observed demonstration indicators over time.</p>
 <div className="h-[290px] pt-2">
 <ResponsiveContainer width="100%" height="100%">
 <AreaChart data={filtered}>
 <CartesianGrid strokeDasharray="3 3" stroke="#e6ecea" />
               <XAxis dataKey="observation_date" tick={{ fill: '#4b5f5d', fontSize: 11 }} />
              <YAxis tick={{ fill: '#4b5f5d', fontSize: 11 }} />
 <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#d7dfdc', color: '#142625', fontSize: '12px' }} />
 <Legend wrapperStyle={{ fontSize: '12px' }} />
 <Area
 type="monotone"
 dataKey="exposed_sand_ha"
 name="Exposed Sand (ha)"
                 stroke="#c48a1d"
                fill="#c48a1d"
 fillOpacity={0.2}
 />
 <Area
 type="monotone"
 dataKey="vegetation_loss_ha"
 name="Riparian Veg Loss Proxy (ha)"
 stroke="#c44b4b"
 fill="#c44b4b"
 fillOpacity={0.2}
 />
 </AreaChart>
 </ResponsiveContainer>
 </div>
 </div>

 <div className="rounded-md bg-white border border-[#d7dfdc] p-4 space-y-2">
 <h3 className="text-sm font-semibold text-[#142625]">Bank Erosion Index & Channel Shift (m)</h3>
 <p className="text-xs text-[#4b5f5d]">Indicators warranting hydrological / field inspection follow-up.</p>
 <div className="h-[290px] pt-2">
 <ResponsiveContainer width="100%" height="100%">
 <LineChart data={filtered}>
 <CartesianGrid strokeDasharray="3 3" stroke="#e6ecea" />
               <XAxis dataKey="observation_date" tick={{ fill: '#4b5f5d', fontSize: 11 }} />
              <YAxis tick={{ fill: '#4b5f5d', fontSize: 11 }} />
 <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#d7dfdc', color: '#142625', fontSize: '12px' }} />
 <Legend wrapperStyle={{ fontSize: '12px' }} />
 <Line
 type="monotone"
 dataKey="bank_erosion_index"
 name="Bank Erosion Index (0-100)"
 stroke="#d46a2c"
 strokeWidth={2.5}
 dot={{ r: 4 }}
 />
 <Line
 type="monotone"
 dataKey="channel_shift_m"
 name="Channel Shift (m)"
 stroke="#22d3ee"
 strokeWidth={2.5}
 dot={{ r: 4 }}
 />
 </LineChart>
 </ResponsiveContainer>
 </div>
 </div>
 </div>

 {/* Location-level Table */}
 <div className="rounded-md bg-white border border-[#d7dfdc] p-4">
 <h3 className="text-sm font-semibold text-[#142625] mb-3">Observation Log (Remotely Observed Indicators)</h3>
 <div className="overflow-x-auto">
 <table className="w-full text-left text-xs">
 <thead>
 <tr className="border-b border-[#d7dfdc] text-[#4b5f5d]">
 <th className="py-2 pr-3">Date</th>
 <th className="py-2 pr-3">Exposed Sand</th>
 <th className="py-2 pr-3">Channel Shift</th>
 <th className="py-2 pr-3">Erosion Index</th>
 <th className="py-2 pr-3">Turbidity Proxy</th>
 <th className="py-2">Indicator Classification</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-[#d7dfdc]">
 {filtered.map((m) => (
 <tr key={m.id}>
 <td className="py-2.5 pr-3 font-mono text-[#1f6a5a]">{m.observation_date}</td>
 <td className="py-2.5 pr-3 font-mono">{m.exposed_sand_ha} ha</td>
 <td className="py-2.5 pr-3 font-mono">{m.channel_shift_m} m</td>
 <td className="py-2.5 pr-3 font-mono">{m.bank_erosion_index}</td>
 <td className="py-2.5 pr-3 font-mono">{m.turbidity_proxy}</td>
 <td className="py-2.5 text-[#4b5f5d]">{m.indicator_note}</td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 </div>
 </div>
 );
};
