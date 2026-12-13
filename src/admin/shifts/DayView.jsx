import { cn } from '@/utils/cn';
import { SHIFT_META, SHIFT_ORDER, fmtDateShort } from './meta';
import { EntryChip } from './EntryChip';

export function DayView({ r }) {
  const { selectedDate, today, getCellEntries, guardName, siteName, openEntryModal, deleteEntry, markStatus, duplicateEntry, toggleSelect, selectedIds } = r;
  const date = selectedDate || today;

  const handleDelete = (e) => {
    // eslint-disable-next-line no-alert
    if (window.confirm(`Delete this shift (${e.date} ${e.startTime}–${e.endTime})? This cannot be undone.`)) {deleteEntry(e.id);}
  };

  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold text-theme-primary">{fmtDateShort(date)}</p>
      {SHIFT_ORDER.map((shift) => {
        const M = SHIFT_META[shift];
        const Icon = M.icon;
        const { saved, projected } = getCellEntries(date, shift);
        if (saved.length === 0 && projected.length === 0) {return null;}
        return (
          <div key={shift} className="rounded-2xl border border-theme-muted bg-surface-raised p-4">
            <div className="mb-3 flex items-center gap-2">
              <Icon className={cn('h-4 w-4', M.color)} />
              <span className="font-mono text-[10px] uppercase tracking-wider text-theme-muted">{M.label}</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {saved.map((e) => (
                <EntryChip key={e.id} e={e} guardName={guardName} siteName={siteName} onEdit={openEntryModal} onDelete={handleDelete} onDuplicate={duplicateEntry} onStatus={markStatus} onToggle={toggleSelect} selected={selectedIds.includes(e.id)} />
              ))}
              {projected.map((p) => (
                <EntryChip key={`proj-${p.templateId}-${p.date}`} e={p} guardName={guardName} siteName={siteName} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
