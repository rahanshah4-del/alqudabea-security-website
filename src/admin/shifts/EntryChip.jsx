import { Edit3, Trash2, Copy } from 'lucide-react';
import { cn } from '@/utils/cn';
import { statusColors, statusLabels } from '@/admin/rosterUtils';
import { toMinutes } from '@/utils/date';
import { STATUS_OPTIONS } from './meta';

export function EntryChip({ e, guardName, siteName, onEdit, onDelete, onDuplicate, onStatus, onToggle, selected }) {
  const isProjection = !!e.isProjection;
  const status = e.status || 'scheduled';
  const overnight = toMinutes(e.endTime) < toMinutes(e.startTime);

  return (
    <div className={cn(
      'group rounded-lg border p-2 transition-colors',
      isProjection ? 'border-dashed border-theme-muted bg-surface-muted/20' : 'border-theme-muted bg-surface-muted/40 hover:bg-surface-overlay',
      selected && 'ring-2 ring-accent-500/40',
    )}>
      <div className="flex items-center justify-between gap-1">
        {!isProjection && onToggle && (
          <input type="checkbox" checked={!!selected} onChange={() => onToggle(e.id)} className="h-3.5 w-3.5 accent-[#D4AF37]" aria-label="Select entry" />
        )}
        <span className="truncate text-xs font-medium text-theme-primary">{guardName(e.guardId)}</span>
        {isProjection ? (
          <span className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-theme-muted">Scheduled pattern</span>
        ) : (
          <span className={cn('shrink-0 rounded-lg px-1.5 py-0.5 text-[9px] font-bold', statusColors[status] || statusColors.scheduled)}>{statusLabels[status] || status}</span>
        )}
      </div>
      <p className="mt-1 truncate text-[10px] text-theme-muted">{siteName(e.siteId)}</p>
      <p className="font-mono text-[10px] text-theme-secondary">{e.startTime} – {e.endTime}{overnight ? ' +1' : ''}</p>

      {!isProjection && (
        <div className="mt-1.5 flex items-center gap-1 border-t border-theme-muted pt-1.5">
          <select value={status} onChange={(ev) => onStatus && onStatus(e.id, ev.target.value)} className="h-6 w-full max-w-[90px] rounded-md border border-theme-muted bg-surface-muted/40 text-[9px] text-theme-secondary focus:outline-none" aria-label="Status">
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}
          </select>
          <button onClick={() => onDuplicate && onDuplicate(e)} className="rounded p-1 text-theme-muted transition-colors hover:text-accent-400" title="Duplicate" aria-label="Duplicate"><Copy className="h-3 w-3" /></button>
          <button onClick={() => onEdit && onEdit(e)} className="rounded p-1 text-theme-muted transition-colors hover:text-accent-400" title="Edit" aria-label="Edit"><Edit3 className="h-3 w-3" /></button>
          <button onClick={() => onDelete && onDelete(e)} className="ml-auto rounded p-1 text-theme-muted transition-colors hover:text-danger-400" title="Delete" aria-label="Delete"><Trash2 className="h-3 w-3" /></button>
        </div>
      )}
    </div>
  );
}
