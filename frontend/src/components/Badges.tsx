import type { RiskCategory } from '../types';

export function RiskBadge({ category, score }: { category: RiskCategory | string; score?: number }) {
 const styles: Record<string, string> = {
 critical: 'bg-[#fbf1f1] text-[#b84a4a] border-[#efcaca]',
 high: 'bg-[#fbf3ec] text-[#b85f2a] border-[#f0d4c2]',
 medium: 'bg-[#fbf6ea] text-[#9a6708] border-[#ead9a8]',
 low: 'bg-[#edf5f2] text-[#1f6a5a] border-[#9fc4b9]',
 };
 const cls = styles[category.toLowerCase()] || 'bg-[#f0f3f1] text-[#3f5250] border-[#c8d5d1]';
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
 'Newly detected': 'bg-[#edf5f2] text-[#1f6a5a] border-[#9fc4b9]',
 'Under review': 'bg-[#fbf6ea] text-[#9a6708] border-[#ead9a8]',
 'Field verification required': 'bg-[#fbf1f1] text-[#b84a4a] border-[#efcaca]',
 'Verified by authorized reviewer': 'bg-[#edf5f2] text-[#1f6a5a] border-[#9fc4b9]',
 Closed: 'bg-[#eef1f0] text-[#3f5250] border-[#9aa8a5]',
 };
 const cls = styles[status] || 'bg-[#f0f3f1] text-[#3f5250] border-[#c8d5d1]';
 return (
 <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${cls}`}>
 {status}
 </span>
 );
}

export function PermissionBadge({ status }: { status: string }) {
 const s = status.toLowerCase();
 let cls = 'bg-[#f0f3f1] text-[#3f5250] border-[#c8d5d1]';
 if (s.includes('within')) cls = 'bg-[#edf5f2] text-[#1f6a5a] border-[#9fc4b9]';
 else if (s.includes('outside')) cls = 'bg-[#fbf1f1] text-[#b84a4a] border-[#efcaca]';
 else if (s.includes('manual')) cls = 'bg-[#fbf6ea] text-[#9a6708] border-[#ead9a8]';
 return (
 <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${cls}`}>
 {status}
 </span>
 );
}
