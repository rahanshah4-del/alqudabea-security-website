import { UserCheck, AlertTriangle, UserX, Clock } from 'lucide-react';

export function SummaryCards({ a }) {
  const { summary, loading, filteredRecords } = a;
  const denom = summary.present + summary.late + summary.absent;
  const presentPct = denom ? Math.round((summary.present / denom) * 100) : 100;
  const cards = [
    { label: 'Present', value: `${presentPct}%`, sub: `${summary.present} of ${denom}`, color: 'text-green-400', icon: UserCheck },
    { label: 'Late', value: summary.late, color: 'text-amber-400', icon: AlertTriangle },
    { label: 'Absent', value: summary.absent, color: 'text-danger-400', icon: UserX },
    { label: 'Overtime', value: `${summary.overtimeHours}h`, color: 'text-blue-400', icon: Clock },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-xl border border-theme-muted bg-surface-raised p-3 text-center">
          <c.icon className={`mx-auto h-5 w-5 ${c.color}`} />
          <p className={`mt-1 font-sans text-xl font-bold ${c.color}`}>{loading && filteredRecords.length === 0 ? '—' : c.value}</p>
          {c.sub && <p className="text-[10px] text-theme-muted">{c.sub}</p>}
          <p className="text-[10px] text-theme-muted uppercase tracking-wider">{c.label}</p>
        </div>
      ))}
    </div>
  );
}
