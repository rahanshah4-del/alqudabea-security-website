import { weekdayIndex } from '@/utils/date';
import { cn } from '@/utils/cn';
import { WEEKDAY_LABELS, fmtMonth } from './meta';

export function MonthCalendar({ r }) {
  const { month, today, entries, setSelectedDate, setView } = r;
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstWeekday = weekdayIndex(`${month}-01`);
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  const cells = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - firstWeekday + 1;
    if (dayNum >= 1 && dayNum <= daysInMonth) {
      const date = `${month}-${String(dayNum).padStart(2, '0')}`;
      const count = entries.filter((e) => e.date === date && e.status !== 'cancelled').length;
      cells.push({ key: date, date, count });
    } else {
      cells.push({ key: `pad-${i}` });
    }
  }

  return (
    <div className="rounded-2xl border border-theme-muted bg-surface-raised p-4">
      <p className="mb-3 text-sm font-semibold text-theme-primary">{fmtMonth(month)}</p>
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAY_LABELS.map((w) => <div key={w} className="py-1 text-center font-mono text-[10px] uppercase tracking-wider text-theme-muted">{w}</div>)}
        {cells.map((c) => (
          <div key={c.key} className="min-h-[64px]">
            {c.date ? (
              <button
                onClick={() => { setSelectedDate(c.date); setView('day'); }}
                className={cn('flex h-full w-full flex-col items-center justify-start rounded-lg border p-1 text-center transition-colors hover:border-accent-500/40', c.date === today ? 'border-accent-500/40 bg-accent-500/5' : 'border-theme-muted bg-surface-muted/20')}
              >
                <span className={cn('text-xs font-semibold', c.date === today ? 'text-accent-400' : 'text-theme-primary')}>{Number(c.date.slice(8))}</span>
                {c.count > 0 && <span className="mt-1 rounded bg-accent-500/10 px-1.5 text-[10px] font-bold text-accent-400">{c.count}</span>}
              </button>
            ) : <div className="h-full rounded-lg" />}
          </div>
        ))}
      </div>
    </div>
  );
}
