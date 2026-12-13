import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { cn } from '@/utils/cn';
import { ATT_STATUSES, ATT_STATUS_LABELS } from '@/admin/attendanceUtils';
import { SHIFT_ORDER, SHIFT_META } from '@/admin/shifts/meta';

const inputCls = 'w-full rounded-xl border border-theme-muted bg-surface-muted/40 px-4 py-2.5 text-sm text-theme-primary placeholder:text-theme-muted focus:border-accent-500 focus:outline-none';

export function AttendanceModal({ a }) {
  const { entryModal, setEntryModal, guards, sites, saveManual } = a;
  const initial = entryModal?.initial || {};
  const isEdit = entryModal?.mode === 'edit';

  const [form, setForm] = useState({
    date: initial.date || a.today,
    guardId: initial.guardId || '',
    siteId: initial.siteId || '',
    shift: initial.shift || 'manual',
    clockIn: '',
    clockOut: '',
    status: initial.status || 'present',
    reason: '',
    notes: initial.notes || '',
  });
  const [issues, setIssues] = useState([]);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const handleSave = async () => {
    if (!form.guardId) { setIssues([{ level: 'error', message: 'Guard is required.' }]); return; }
    if (!form.reason.trim()) { setIssues([{ level: 'error', message: 'A reason is required for manual entries.' }]); return; }
    setSaving(true);
    const res = await saveManual(form, isEdit ? 'edit' : 'add', initial.id);
    setSaving(false);
    if (res.ok) { setEntryModal(null); }
    else { setIssues(res.issues); }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={isEdit ? 'Edit attendance' : 'Add attendance'}>
      <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setEntryModal(null)} aria-label="Close" />
      <div className="glass relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6 shadow-overlay">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-sans text-lg font-bold text-theme-primary">{isEdit ? 'Edit Attendance' : 'Add Attendance'}</h2>
          <button onClick={() => setEntryModal(null)} className="rounded-xl p-2 text-theme-muted hover:bg-surface-overlay"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="a-date" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Date *</label><input id="a-date" type="date" value={form.date} onChange={set('date')} className={inputCls} /></div>
          <div><label htmlFor="a-shift" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Shift</label><select id="a-shift" value={form.shift} onChange={set('shift')} className={inputCls}><option value="manual">Manual / unscheduled</option>{SHIFT_ORDER.map((s) => <option key={s} value={s}>{SHIFT_META[s].label}</option>)}</select></div>
          <div><label htmlFor="a-guard" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Guard *</label><select id="a-guard" value={form.guardId} onChange={set('guardId')} className={inputCls}><option value="">— Select guard —</option>{guards.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
          <div><label htmlFor="a-site" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Site</label><select id="a-site" value={form.siteId} onChange={set('siteId')} className={inputCls}><option value="">— Select site —</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label htmlFor="a-in" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Clock In</label><input id="a-in" type="time" value={form.clockIn} onChange={set('clockIn')} className={inputCls} /></div>
          <div><label htmlFor="a-out" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Clock Out</label><input id="a-out" type="time" value={form.clockOut} onChange={set('clockOut')} className={inputCls} /></div>
          <div><label htmlFor="a-status" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Status</label><select id="a-status" value={form.status} onChange={set('status')} className={inputCls}>{ATT_STATUSES.map((s) => <option key={s} value={s}>{ATT_STATUS_LABELS[s]}</option>)}</select></div>
          <div className="sm:col-span-2"><label htmlFor="a-reason" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Reason *</label><textarea id="a-reason" value={form.reason} onChange={set('reason')} className={cn(inputCls, 'min-h-[56px]')} placeholder="Why is this being entered/corrected?" /></div>
        </div>

        {issues.length > 0 && (
          <div className="mt-3 space-y-1">
            {issues.map((i, idx) => <p key={`${i.code || idx}-${i.message}`} className={cn('text-xs', i.level === 'error' ? 'text-danger-400' : 'text-amber-400')}>{i.message}</p>)}
          </div>
        )}

        <div className="mt-5 flex gap-3">
          <button onClick={() => setEntryModal(null)} className="flex-1 rounded-xl border border-theme-muted py-2.5 text-sm font-medium text-theme-secondary hover:bg-surface-overlay">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 rounded-xl bg-accent-500 py-2.5 text-sm font-medium text-white hover:bg-accent-400 disabled:opacity-40"><Check className="mr-1 inline h-4 w-4" />{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}
