import { Trash2, Edit3, Copy, ArrowRightLeft } from 'lucide-react';
import { cn } from '@/utils/cn';
import { statusColors, statusLabels } from '@/admin/rosterUtils';
import { STATUS_OPTIONS, SHIFT_META } from './meta';

export function HistoryTable({ r }) {
  const { filteredEntries, guardName, siteName, entryStatus, openEntryModal, deleteEntry, duplicateEntry, toggleSelect, selectedIds, bulkStatus, bulkDelete, swapGuards } = r;

  const handleDelete = (e) => {
    // eslint-disable-next-line no-alert
    if (window.confirm(`Delete this shift (${e.date} ${e.startTime}–${e.endTime})? This cannot be undone.`)) {deleteEntry(e.id);}
  };

  const handleBulkDelete = () => {
    // eslint-disable-next-line no-alert
    if (window.confirm(`Delete ${selectedIds.length} selected shift(s)? This cannot be undone.`)) {bulkDelete(selectedIds);}
  };

  return (
    <div className="space-y-3">
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-accent-500/30 bg-accent-500/5 px-3 py-2">
          <span className="text-sm font-medium text-accent-400">{selectedIds.length} selected</span>
          <select onChange={(e) => { if (e.target.value) {bulkStatus(selectedIds, e.target.value);} }} className="rounded-lg border border-theme-muted bg-surface-raised px-2 py-1 text-xs text-theme-secondary focus:outline-none" defaultValue="" aria-label="Bulk set status">
            <option value="" disabled>Set status…</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}
          </select>
          {selectedIds.length === 2 && (
            <button onClick={() => swapGuards(selectedIds[0], selectedIds[1])} className="flex items-center gap-1 rounded-lg border border-theme-muted px-2 py-1 text-xs text-theme-secondary hover:border-accent-500/30"><ArrowRightLeft className="h-3 w-3" /> Swap guards</button>
          )}
          <button onClick={handleBulkDelete} className="ml-auto flex items-center gap-1 rounded-lg bg-danger-500/10 px-2 py-1 text-xs text-danger-400 hover:bg-danger-500/20"><Trash2 className="h-3 w-3" /> Delete selected</button>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-theme-muted">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-theme-muted bg-surface-muted/40">
            <tr>
              <th className="w-8 px-3 py-3" />
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Date</th>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Guard</th>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Site</th>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Shift</th>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Time</th>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Status</th>
              <th className="px-3 py-3" />
            </tr>
          </thead>
          <tbody>
            {filteredEntries.map((e) => {
              const M = SHIFT_META[e.shift] || SHIFT_META.morning;
              const status = entryStatus(e);
              return (
                <tr key={e.id} className="border-b border-theme-muted transition-colors hover:bg-surface-muted/40">
                  <td className="px-3 py-3"><input type="checkbox" checked={selectedIds.includes(e.id)} onChange={() => toggleSelect(e.id)} className="h-3.5 w-3.5 accent-[#D4AF37]" aria-label="Select" /></td>
                  <td className="px-3 py-3 text-theme-secondary">{e.date}</td>
                  <td className="px-3 py-3 font-medium text-theme-primary">{guardName(e.guardId)}</td>
                  <td className="px-3 py-3 text-theme-secondary">{siteName(e.siteId)}</td>
                  <td className="px-3 py-3"><span className="flex items-center gap-1 text-theme-secondary"><M.icon className={cn('h-3.5 w-3.5', M.color)} />{M.label}</span></td>
                  <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{e.startTime} – {e.endTime}</td>
                  <td className="px-3 py-3"><span className={cn('rounded-lg px-2 py-0.5 text-[10px] font-bold', statusColors[status] || statusColors.scheduled)}>{statusLabels[status] || status}</span></td>
                  <td className="px-3 py-3">
                    <div className="flex gap-1">
                      <button onClick={() => duplicateEntry(e)} className="rounded p-1 text-theme-muted transition-colors hover:text-accent-400" title="Duplicate" aria-label="Duplicate"><Copy className="h-3.5 w-3.5" /></button>
                      <button onClick={() => openEntryModal(e)} className="rounded p-1 text-theme-muted transition-colors hover:text-accent-400" title="Edit" aria-label="Edit"><Edit3 className="h-3.5 w-3.5" /></button>
                      <button onClick={() => handleDelete(e)} className="rounded p-1 text-theme-muted transition-colors hover:text-danger-400" title="Delete" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredEntries.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-10 text-center text-sm text-theme-muted">No entries match your filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
