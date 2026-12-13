import { ShieldCheck, AlertTriangle, Clock } from 'lucide-react';

export function SummaryCards({ r }) {
  const { summary, loading } = r;
  const cards = [
    { label: 'Coverage', value: `${summary.pct}%`, color: summary.pct >= 100 ? 'text-green-400' : 'text-amber-400', icon: ShieldCheck },
    { label: 'Unfilled slots', value: summary.unfilled, color: summary.unfilled ? 'text-danger-400' : 'text-green-400', icon: AlertTriangle },
    { label: 'Conflicts', value: summary.conflicts, color: summary.conflicts ? 'text-danger-400' : 'text-green-400', icon: AlertTriangle },
    { label: 'Hours this week', value: `${summary.hours}h`, color: 'text-blue-400', icon: Clock },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-xl border border-theme-muted bg-surface-raised p-3 text-center">
          <c.icon className={`mx-auto h-5 w-5 ${c.color}`} />
          <p className={`mt-1 font-sans text-xl font-bold ${c.color}`}>{loading ? '—' : c.value}</p>
          <p className="text-[10px] text-theme-muted uppercase tracking-wider">{c.label}</p>
        </div>
      ))}
    </div>
  );
}
