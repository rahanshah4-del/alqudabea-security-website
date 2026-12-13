import { useMemo, useState } from 'react';
import { X, Check } from 'lucide-react';
import { autoAssign, computeHours } from '@/admin/rosterUtils';
import { fmtDate } from './meta';

export function AutoAssignModal({ r }) {
  const { closeAutoAssign, openSlots, guards, entries, applyAutoAssign, guardName, siteName } = r;
  const [applying, setApplying] = useState(false);

  const available = useMemo(() => guards.filter((g) => g.status !== 'Leave'), [guards]);
  const preview = useMemo(() => autoAssign({ slots: openSlots, guards: available, existingEntries: entries }), [openSlots, available, entries]);

  const hoursPerGuard = useMemo(() => {
    const all = [...entries, ...preview.assignments.map((a) => ({ ...a, id: `preview-${a.templateId}-${a.date}` }))];
    return available.map((g) => ({ id: g.id, name: g.name, hours: Math.round((computeHours(all, g.id) / 60) * 10) / 10 })).sort((a, b) => a.hours - b.hours);
  }, [entries, preview.assignments, available]);

  const handleApply = async () => {
    setApplying(true);
    await applyAutoAssign(preview.assignments);
    setApplying(false);
    closeAutoAssign();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Auto assign preview">
      <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeAutoAssign} aria-label="Close" />
      <div className="glass relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6 shadow-overlay">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-sans text-lg font-bold text-theme-primary">Auto Assign Preview</h2>
          <button onClick={closeAutoAssign} className="rounded-xl p-2 text-theme-muted hover:bg-surface-overlay"><X className="h-5 w-5" /></button>
        </div>

        <p className="text-sm text-theme-muted">{preview.assignments.length} assignment(s) proposed · {preview.unfilled.length} unfilled</p>

        <div className="mt-3 max-h-[38vh] space-y-1 overflow-y-auto">
          {preview.assignments.map((a) => (
            <div key={`${a.templateId}-${a.date}`} className="flex items-center justify-between rounded-lg border border-theme-muted bg-surface-muted/40 px-3 py-2 text-xs">
              <span className="text-theme-secondary">{fmtDate(a.date)} · {a.startTime}–{a.endTime} · {siteName(a.siteId)}</span>
              <span className="font-medium text-accent-400">{guardName(a.guardId)}</span>
            </div>
          ))}
          {preview.unfilled.map((u) => (
            <div key={`${u.templateId}-${u.date}`} className="flex items-center justify-between rounded-lg border border-danger-500/30 bg-danger-500/5 px-3 py-2 text-xs text-danger-400">
              <span>{fmtDate(u.date)} · {u.startTime}–{u.endTime} · {siteName(u.siteId)}</span>
              <span>No guard available</span>
            </div>
          ))}
          {preview.assignments.length === 0 && preview.unfilled.length === 0 && (
            <p className="py-6 text-center text-sm text-theme-muted">No open slots this week.</p>
          )}
        </div>

        <div className="mt-4">
          <p className="mb-1 text-[10px] font-bold text-theme-muted uppercase">Resulting hours per guard</p>
          <div className="space-y-1">
            {hoursPerGuard.map((g) => (
              <div key={g.id} className="flex justify-between text-xs text-theme-secondary"><span>{g.name}</span><span>{g.hours}h</span></div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button onClick={closeAutoAssign} className="flex-1 rounded-xl border border-theme-muted py-2.5 text-sm font-medium text-theme-secondary hover:bg-surface-overlay">Cancel</button>
          <button onClick={handleApply} disabled={applying || preview.assignments.length === 0} className="flex-1 rounded-xl bg-accent-500 py-2.5 text-sm font-medium text-white hover:bg-accent-400 disabled:opacity-40"><Check className="mr-1 inline h-4 w-4" />{applying ? 'Applying…' : 'Confirm & Apply'}</button>
        </div>
      </div>
    </div>
  );
}
