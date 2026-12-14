import type { RiskCategory } from '../types';

export function RiskBadge({ category, score }: { category: RiskCategory | string; score?: number }) {
  const styles: Record<string, string> = {
    critical: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    high: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    medium: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  };
  const cls = styles[category.toLowerCase()] || 'bg-slate-500/15 text-slate-300 border-slate-500/40';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      <span className="uppercase tracking-wide">{category}</span>
      {score !== undefined && <span className="font-mono opacity-90">({score.toFixed(0)})</span>}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    'Newly detected': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    'Under review': 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    'Field verification required': 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    'Verified by authorized reviewer': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    Closed: 'bg-slate-600/25 text-slate-300 border-slate-500/35',
  };
  const cls = styles[status] || 'bg-slate-700/40 text-slate-300 border-slate-600';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${cls}`}>
      {status}
    </span>
  );
}

export function PermissionBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  let cls = 'bg-slate-700/40 text-slate-300 border-slate-600';
  if (s.includes('within')) cls = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  else if (s.includes('outside')) cls = 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  else if (s.includes('manual')) cls = 'bg-amber-500/15 text-amber-300 border-amber-500/35';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${cls}`}>
      {status}
    </span>
  );
}
