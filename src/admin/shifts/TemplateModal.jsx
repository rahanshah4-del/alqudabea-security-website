import { useState } from 'react';
import { X, Check, Trash2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import { DAYS_MAP } from '@/admin/rosterUtils';
import { SHIFT_META, SHIFT_ORDER, WEEKDAY_LABELS } from './meta';

const inputCls = 'w-full rounded-xl border border-theme-muted bg-surface-muted/40 px-4 py-2.5 text-sm text-theme-primary placeholder:text-theme-muted focus:border-accent-500 focus:outline-none';

export function TemplateModal({ r }) {
  const { templateModal, closeTemplateModal, guards, sites, addTemplate, updateTemplate, deleteTemplate } = r;
  const t = templateModal?.template || {};
  const isEdit = templateModal?.mode === 'edit';

  const [form, setForm] = useState({
    guardId: t.guardId || '',
    siteId: t.siteId || '',
    shift: t.shift || 'morning',
    startTime: t.startTime || '06:00',
    endTime: t.endTime || '14:00',
    dayOfWeek: Array.isArray(t.dayOfWeek) ? t.dayOfWeek : (t.days ? (DAYS_MAP[t.days] || [0, 1, 2, 3, 4]) : [0, 1, 2, 3, 4]),
    active: t.active !== false,
  });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const toggleDay = (idx) => {
    setForm((p) => {
      const has = p.dayOfWeek.includes(idx);
      return { ...p, dayOfWeek: has ? p.dayOfWeek.filter((d) => d !== idx) : [...p.dayOfWeek, idx].sort() };
    });
  };

  const handleSave = async () => {
    if (!form.guardId || !form.siteId || !form.startTime || !form.endTime) {
      setErr('Guard, site, start, and end are required.');
      return;
    }
    if (form.dayOfWeek.length === 0) {
      setErr('Select at least one weekday (otherwise the template cannot generate).');
      return;
    }
    setErr('');
    setSaving(true);
    try {
      const data = {
        guardId: form.guardId,
        siteId: form.siteId,
        shift: form.shift,
        startTime: form.startTime,
        endTime: form.endTime,
        dayOfWeek: form.dayOfWeek,
        active: form.active,
      };
      if (isEdit) {await updateTemplate(t.id, data);}
      else {await addTemplate(data);}
      closeTemplateModal();
    } catch (e) {
      setErr(e?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    // eslint-disable-next-line no-alert
    if (window.confirm('Delete this template? This cannot be undone.')) {
      await deleteTemplate(t.id);
      closeTemplateModal();
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={isEdit ? 'Edit template' : 'Add template'}>
      <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeTemplateModal} aria-label="Close" />
      <div className="glass relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6 shadow-overlay">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-sans text-lg font-bold text-theme-primary">{isEdit ? 'Edit Template' : 'Add Template'}</h2>
          <button onClick={closeTemplateModal} className="rounded-xl p-2 text-theme-muted hover:bg-surface-overlay"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="t-guard" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Guard *</label><select id="t-guard" value={form.guardId} onChange={set('guardId')} className={inputCls}><option value="">— Select guard —</option>{guards.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
          <div><label htmlFor="t-site" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Site *</label><select id="t-site" value={form.siteId} onChange={set('siteId')} className={inputCls}><option value="">— Select site —</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label htmlFor="t-shift" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Shift *</label><select id="t-shift" value={form.shift} onChange={set('shift')} className={inputCls}>{SHIFT_ORDER.map((s) => <option key={s} value={s}>{SHIFT_META[s].label}</option>)}</select></div>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 text-sm text-theme-secondary"><input type="checkbox" checked={form.active} onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))} className="h-4 w-4 accent-[#D4AF37]" /> Active</label>
          </div>
          <div><label htmlFor="t-start" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Start *</label><input id="t-start" type="time" value={form.startTime} onChange={set('startTime')} className={inputCls} /></div>
          <div><label htmlFor="t-end" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">End *</label><input id="t-end" type="time" value={form.endTime} onChange={set('endTime')} className={inputCls} /></div>
        </div>

        <div className="mt-3">
          <p className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Days *</p>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAY_LABELS.map((w, idx) => (
              <button key={w} onClick={() => toggleDay(idx)} className={cn('rounded-lg border px-3 py-1.5 text-xs font-medium transition-all', form.dayOfWeek.includes(idx) ? 'border-accent-500/40 bg-accent-500/10 text-accent-400' : 'border-theme-muted text-theme-muted hover:text-theme-primary')}>{w}</button>
            ))}
          </div>
        </div>

        {err && <p className="mt-3 text-xs text-danger-400">{err}</p>}

        <div className="mt-5 flex gap-3">
          {isEdit && <button onClick={handleDelete} className="flex items-center gap-1 rounded-xl border border-danger-500/30 px-3 py-2.5 text-sm text-danger-400 hover:bg-danger-500/10"><Trash2 className="h-4 w-4" /></button>}
          <button onClick={closeTemplateModal} className="flex-1 rounded-xl border border-theme-muted py-2.5 text-sm font-medium text-theme-secondary hover:bg-surface-overlay">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 rounded-xl bg-accent-500 py-2.5 text-sm font-medium text-white hover:bg-accent-400 disabled:opacity-40"><Check className="mr-1 inline h-4 w-4" />{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}
