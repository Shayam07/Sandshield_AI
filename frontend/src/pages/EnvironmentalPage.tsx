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
import type { EnvironmentalMetric, RiverStretch } from '../types';

export const EnvironmentalPage: React.FC = () => {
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

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-teal-500/10 border border-teal-500/30 p-4 flex items-start gap-3 text-xs text-teal-100">
        <Info className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-teal-300">Remotely Observed Indicators Notice:</strong> No ground-truth ecological
          survey data is bundled in this prototype. All trends below are labelled as{' '}
          <strong>remotely observed demonstration indicators</strong> (derived spectral/morphological proxies) rather than
          confirmed ecological damage measurements.
        </div>
      </div>

      {/* Stretch Selector */}
      <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">River Corridor Environmental Indicators</h2>
          <p className="text-xs text-slate-400">Multi-month remote-sensing indicator trajectories per monitored stretch.</p>
        </div>
        <select
          value={selectedStretchId}
          onChange={(e) => setSelectedStretchId(Number(e.target.value))}
          className="rounded-lg bg-[#060d18] border border-slate-700 px-3 py-2 text-xs text-slate-100 min-w-[260px]"
        >
          {stretches.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Summary KPIs */}
      {latest && earliest && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Exposed Sand Area (Latest Proxy)</div>
            <div className="text-2xl font-bold font-mono text-amber-300 mt-1">{latest.exposed_sand_ha} ha</div>
            <div className="text-[11px] text-slate-400 mt-1">
              {(latest.exposed_sand_ha - earliest.exposed_sand_ha >= 0 ? '+' : '') +
                (latest.exposed_sand_ha - earliest.exposed_sand_ha).toFixed(1)}{' '}
              ha since {earliest.observation_date}
            </div>
          </div>

          <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Estimated Channel Shift</div>
            <div className="text-2xl font-bold font-mono text-cyan-300 mt-1">{latest.channel_shift_m} m</div>
            <div className="text-[11px] text-slate-400 mt-1">Remotely observed thalweg offset</div>
          </div>

          <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Bank Erosion Indicator</div>
            <div className="text-2xl font-bold font-mono text-rose-300 mt-1">{latest.bank_erosion_index} / 100</div>
            <div className="text-[11px] text-slate-400 mt-1">Relative shoreline retreat index</div>
          </div>

          <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Riparian Vegetation Loss Proxy</div>
            <div className="text-2xl font-bold font-mono text-emerald-300 mt-1">{latest.vegetation_loss_ha} ha</div>
            <div className="text-[11px] text-slate-400 mt-1">Cumulative observed NDVI proxy drop</div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 space-y-2">
          <h3 className="text-sm font-semibold text-slate-100">Exposed Sand Area & Vegetation Loss Trend (ha)</h3>
          <p className="text-xs text-slate-400">Remotely observed demonstration indicators over time.</p>
          <div className="h-[290px] pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={filtered}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="observation_date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f1d33', borderColor: '#334155', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="exposed_sand_ha"
                  name="Exposed Sand (ha)"
                  stroke="#fbbf24"
                  fill="#fbbf24"
                  fillOpacity={0.2}
                />
                <Area
                  type="monotone"
                  dataKey="vegetation_loss_ha"
                  name="Riparian Veg Loss Proxy (ha)"
                  stroke="#f43f5e"
                  fill="#f43f5e"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 space-y-2">
          <h3 className="text-sm font-semibold text-slate-100">Bank Erosion Index & Channel Shift (m)</h3>
          <p className="text-xs text-slate-400">Indicators warranting hydrological / field inspection follow-up.</p>
          <div className="h-[290px] pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filtered}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="observation_date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f1d33', borderColor: '#334155', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="bank_erosion_index"
                  name="Bank Erosion Index (0-100)"
                  stroke="#fb923c"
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
      <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
        <h3 className="text-sm font-semibold text-slate-100 mb-3">Observation Log (Remotely Observed Indicators)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Exposed Sand</th>
                <th className="py-2 pr-3">Channel Shift</th>
                <th className="py-2 pr-3">Erosion Index</th>
                <th className="py-2 pr-3">Turbidity Proxy</th>
                <th className="py-2">Indicator Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-3 font-mono text-cyan-300">{m.observation_date}</td>
                  <td className="py-2.5 pr-3 font-mono">{m.exposed_sand_ha} ha</td>
                  <td className="py-2.5 pr-3 font-mono">{m.channel_shift_m} m</td>
                  <td className="py-2.5 pr-3 font-mono">{m.bank_erosion_index}</td>
                  <td className="py-2.5 pr-3 font-mono">{m.turbidity_proxy}</td>
                  <td className="py-2.5 text-slate-400">{m.indicator_note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
