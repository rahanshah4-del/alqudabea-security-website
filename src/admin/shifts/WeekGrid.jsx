import { addDays, weekdayIndex } from '@/utils/date';
import { cn } from '@/utils/cn';
import { SHIFT_META, SHIFT_ORDER, WEEKDAY_LABELS } from './meta';
import { EntryChip } from './EntryChip';

export function WeekGrid({ r }) {
  const { weekStart, today, getCellEntries, guardName, siteName, openEntryModal, deleteEntry, markStatus, duplicateEntry, toggleSelect, selectedIds } = r;
  const dates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const handleDelete = (e) => {
    // eslint-disable-next-line no-alert
    if (window.confirm(`Delete this shift (${e.date} ${e.startTime}–${e.endTime})? This cannot be undone.`)) {deleteEntry(e.id);}
  };

  return (
    <div className="overflow-x-auto rounded-2xl border border-theme-muted">
      <div className="min-w-[880px]">
        <div className="grid grid-cols-8 border-b border-theme-muted bg-surface-muted/40">
          <div className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Shift</div>
          {dates.map((d) => (
            <div key={d} className="px-2 py-3 text-center">
              <p className="font-mono text-[10px] uppercase tracking-wider text-theme-muted">{WEEKDAY_LABELS[weekdayIndex(d)]}</p>
              <p className={cn('font-sans text-sm font-semibold', d === today ? 'text-accent-400' : 'text-theme-primary')}>{d.slice(8)}</p>
            </div>
          ))}
        </div>

        {SHIFT_ORDER.map((shift) => {
          const M = SHIFT_META[shift];
          const Icon = M.icon;
          return (
            <div key={shift} className="grid grid-cols-8 border-b border-theme-muted last:border-b-0">
              <div className="flex items-center gap-2 px-3 py-3">
                <Icon className={cn('h-4 w-4', M.color)} />
                <span className="font-mono text-[10px] uppercase tracking-wider text-theme-muted">{M.label}</span>
              </div>
              {dates.map((d) => {
                const { saved, projected } = getCellEntries(d, shift);
                return (
                  <div key={d} className="min-h-[92px] space-y-1.5 p-2">
                    {saved.map((e) => (
                      <EntryChip key={e.id} e={e} guardName={guardName} siteName={siteName} onEdit={openEntryModal} onDelete={handleDelete} onDuplicate={duplicateEntry} onStatus={markStatus} onToggle={toggleSelect} selected={selectedIds.includes(e.id)} />
                    ))}
                    {projected.map((p) => (
                      <EntryChip key={`proj-${p.templateId}-${p.date}`} e={p} guardName={guardName} siteName={siteName} />
                    ))}
                    {saved.length === 0 && projected.length === 0 && (
                      <button onClick={() => openEntryModal({ date: d, shift })} className="w-full rounded-lg border border-dashed border-theme-muted p-2 text-[10px] text-theme-muted opacity-0 transition-opacity hover:opacity-100 hover:text-accent-400" aria-label={`Add shift on ${d}`}>+ Add</button>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
