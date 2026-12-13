import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { cn } from '@/utils/cn';
import { validateEntry, statusLabels } from '@/admin/rosterUtils';
import { SHIFT_META, SHIFT_ORDER, STATUS_OPTIONS } from './meta';

const inputCls = 'w-full rounded-xl border border-theme-muted bg-surface-muted/40 px-4 py-2.5 text-sm text-theme-primary placeholder:text-theme-muted focus:border-accent-500 focus:outline-none';

export function EntryModal({ r }) {
  const { entryModal, closeEntryModal, guards, sites, entries, today, selectedDate, saveEntry } = r;
  const initial = entryModal?.initial || {};
  const isEdit = entryModal?.mode === 'edit';
  const id = initial.id;

  const [form, setForm] = useState({
    date: initial.date || selectedDate || today,
    guardId: initial.guardId || '',
    siteId: initial.siteId || '',
    shift: initial.shift || 'morning',
    startTime: initial.startTime || '06:00',
    endTime: initial.endTime || '14:00',
    status: initial.status || 'scheduled',
    notes: initial.notes || '',
  });
  const [issues, setIssues] = useState([]);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const handleSave = async () => {
    const entry = {
      date: form.date,
      guardId: form.guardId || null,
      siteId: form.siteId || null,
      shift: form.shift,
      startTime: form.startTime,
      endTime: form.endTime,
      status: form.status,
      notes: form.notes,
      templateId: initial.templateId ?? null,
    };
    const guard = guards.find((g) => g.id === entry.guardId) || null;
    const site = sites.find((s) => s.id === entry.siteId) || null;
    const others = isEdit ? entries.filter((e) => e.id !== id) : entries;
    const result = validateEntry(entry, others, guard, site);
    setIssues(result);

    const errors = result.filter((i) => i.level === 'error');
    const warnings = result.filter((i) => i.level === 'warning');
    if (errors.length) {return;}
    if (warnings.length) {
      // eslint-disable-next-line no-alert
      if (!window.confirm(`Warnings:\n${warnings.map((w) => `• ${w.message}`).join('\n')}\n\nSave anyway?`)) {return;}
    }

    setSaving(true);
    try {
      await saveEntry(entry, isEdit ? 'edit' : 'add', id);
      closeEntryModal();
    } catch (e) {
      setIssues([{ code: 'save_error', level: 'error', message: e?.message || 'Save failed.' }]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={isEdit ? 'Edit shift' : 'Add shift'}>
      <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeEntryModal} aria-label="Close" />
      <div className="glass relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6 shadow-overlay">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-sans text-lg font-bold text-theme-primary">{isEdit ? 'Edit Shift' : 'Add Shift'}</h2>
          <button onClick={closeEntryModal} className="rounded-xl p-2 text-theme-muted hover:bg-surface-overlay"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="e-date" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Date *</label><input id="e-date" type="date" value={form.date} onChange={set('date')} className={inputCls} /></div>
          <div><label htmlFor="e-shift" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Shift *</label><select id="e-shift" value={form.shift} onChange={set('shift')} className={inputCls}>{SHIFT_ORDER.map((s) => <option key={s} value={s}>{SHIFT_META[s].label}</option>)}</select></div>
          <div><label htmlFor="e-guard" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Guard *</label><select id="e-guard" value={form.guardId} onChange={set('guardId')} className={inputCls}><option value="">— Select guard —</option>{guards.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
          <div><label htmlFor="e-site" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Site *</label><select id="e-site" value={form.siteId} onChange={set('siteId')} className={inputCls}><option value="">— Select site —</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label htmlFor="e-start" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Start *</label><input id="e-start" type="time" value={form.startTime} onChange={set('startTime')} className={inputCls} /></div>
          <div><label htmlFor="e-end" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">End *</label><input id="e-end" type="time" value={form.endTime} onChange={set('endTime')} className={inputCls} /></div>
          <div><label htmlFor="e-status" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Status</label><select id="e-status" value={form.status} onChange={set('status')} className={inputCls}>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}</select></div>
          <div className="sm:col-span-2"><label htmlFor="e-notes" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Notes</label><textarea id="e-notes" value={form.notes} onChange={set('notes')} className={cn(inputCls, 'min-h-[64px]')} placeholder="Optional notes" /></div>
        </div>

        {issues.length > 0 && (
          <div className="mt-3 space-y-1">
            {issues.map((issue) => (
              <p key={`${issue.code}-${issue.message}`} className={cn('text-xs', issue.level === 'error' ? 'text-danger-400' : 'text-amber-400')}>{issue.message}</p>
            ))}
          </div>
        )}

        <div className="mt-5 flex gap-3">
          <button onClick={closeEntryModal} className="flex-1 rounded-xl border border-theme-muted py-2.5 text-sm font-medium text-theme-secondary hover:bg-surface-overlay">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 rounded-xl bg-accent-500 py-2.5 text-sm font-medium text-white hover:bg-accent-400 disabled:opacity-40"><Check className="mr-1 inline h-4 w-4" />{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}
