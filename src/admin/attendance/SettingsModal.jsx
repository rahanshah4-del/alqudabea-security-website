import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { DEFAULT_SETTINGS } from '@/admin/attendanceUtils';

const inputCls = 'w-full rounded-xl border border-theme-muted bg-surface-muted/40 px-4 py-2.5 text-sm text-theme-primary placeholder:text-theme-muted focus:border-accent-500 focus:outline-none';

export function SettingsModal({ a }) {
  const { settings, setSettingsOpen, saveSettings } = a;
  const [form, setForm] = useState({ ...DEFAULT_SETTINGS, ...settings });
  const [issues, setIssues] = useState([]);

  const num = (k) => (e) => setForm((p) => ({ ...p, [k]: parseInt(e.target.value, 10) || 0 }));
  const bool = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.checked }));

  const handleSave = async () => {
    const res = await saveSettings(form);
    if (res.ok) { setSettingsOpen(false); }
    else { setIssues(res.issues); }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Attendance settings">
      <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSettingsOpen(false)} aria-label="Close" />
      <div className="glass relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl p-6 shadow-overlay">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-sans text-lg font-bold text-theme-primary">Attendance Settings</h2>
          <button onClick={() => setSettingsOpen(false)} className="rounded-xl p-2 text-theme-muted hover:bg-surface-overlay"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="s-grace" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Grace (min)</label><input id="s-grace" type="number" value={form.graceMinutes} onChange={num('graceMinutes')} className={inputCls} /></div>
          <div><label htmlFor="s-close" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Auto-close after (min)</label><input id="s-close" type="number" value={form.autoCloseAfterShiftMinutes} onChange={num('autoCloseAfterShiftMinutes')} className={inputCls} /></div>
          <div><label htmlFor="s-ot" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Overtime threshold (min)</label><input id="s-ot" type="number" value={form.overtimeThresholdMinutes} onChange={num('overtimeThresholdMinutes')} className={inputCls} /></div>
          <div><label htmlFor="s-look" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Lookback (days)</label><input id="s-look" type="number" value={form.autoLookbackDays} onChange={num('autoLookbackDays')} className={inputCls} /></div>
          <div><label htmlFor="s-max" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Max shift (hours)</label><input id="s-max" type="number" value={form.maxShiftHours} onChange={num('maxShiftHours')} className={inputCls} /></div>
          <div className="space-y-2 pt-4">
            <label className="flex items-center gap-2 text-sm text-theme-secondary"><input type="checkbox" checked={form.autoMarkAbsent} onChange={bool('autoMarkAbsent')} className="h-4 w-4 accent-[#D4AF37]" /> Auto-mark absent</label>
            <p className="text-[10px] text-theme-muted">Marks guards absent automatically after shift end. Enable only after attendance is being recorded daily.</p>
            <label className="flex items-center gap-2 text-sm text-theme-secondary"><input type="checkbox" checked={form.autoCloseForgotten} onChange={bool('autoCloseForgotten')} className="h-4 w-4 accent-[#D4AF37]" /> Auto-close forgotten</label>
          </div>
        </div>

        {issues.length > 0 && <div className="mt-3 space-y-1">{issues.map((m) => <p key={m} className="text-xs text-danger-400">{m}</p>)}</div>}

        <div className="mt-5 flex gap-3">
          <button onClick={() => setSettingsOpen(false)} className="flex-1 rounded-xl border border-theme-muted py-2.5 text-sm font-medium text-theme-secondary hover:bg-surface-overlay">Cancel</button>
          <button onClick={handleSave} className="flex-1 rounded-xl bg-accent-500 py-2.5 text-sm font-medium text-white hover:bg-accent-400"><Check className="mr-1 inline h-4 w-4" /> Save</button>
        </div>
      </div>
    </div>
  );
}
