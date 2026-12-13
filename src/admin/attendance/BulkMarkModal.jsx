import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { ATT_STATUSES, ATT_STATUS_LABELS } from '@/admin/attendanceUtils';
import { SHIFT_ORDER, SHIFT_META } from '@/admin/shifts/meta';

const inputCls = 'w-full rounded-xl border border-theme-muted bg-surface-muted/40 px-4 py-2.5 text-sm text-theme-primary placeholder:text-theme-muted focus:border-accent-500 focus:outline-none';

export function BulkMarkModal({ a }) {
  const { setBulkOpen, rosterEntries, guardName, siteName, bulkMark } = a;
  const [date, setDate] = useState(a.today);
  const [shift, setShift] = useState('');
  const [siteId, setSiteId] = useState('');
  const [status, setStatus] = useState('present');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState([]);

  const build = () => {
    const rows = rosterEntries.filter((e) => e.date === date && e.status !== 'cancelled' && (!shift || e.shift === shift) && (!siteId || e.siteId === siteId));
    setPreview(rows);
  };

  const apply = async () => {
    const rows = preview.map((e) => ({ date: e.date, guardId: e.guardId, siteId: e.siteId, rosterEntryId: e.id, shift: e.shift }));
    await bulkMark(rows, status, reason.trim());
    setBulkOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Bulk mark attendance">
      <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setBulkOpen(false)} aria-label="Close" />
      <div className="glass relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl p-6 shadow-overlay">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-sans text-lg font-bold text-theme-primary">Bulk Mark</h2>
          <button onClick={() => setBulkOpen(false)} className="rounded-xl p-2 text-theme-muted hover:bg-surface-overlay"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid gap-3">
          <div><label htmlFor="bm-date" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Date</label><input id="bm-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} /></div>
          <div><label htmlFor="bm-shift" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Shift</label><select id="bm-shift" value={shift} onChange={(e) => setShift(e.target.value)} className={inputCls}><option value="">All shifts</option>{SHIFT_ORDER.map((s) => <option key={s} value={s}>{SHIFT_META[s].label}</option>)}</select></div>
          <div><label htmlFor="bm-site" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Site</label><select id="bm-site" value={siteId} onChange={(e) => setSiteId(e.target.value)} className={inputCls}><option value="">All sites</option>{a.sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label htmlFor="bm-status" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Mark as</label><select id="bm-status" value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>{ATT_STATUSES.map((s) => <option key={s} value={s}>{ATT_STATUS_LABELS[s]}</option>)}</select></div>
          <div><label htmlFor="bm-reason" className="mb-1 block text-[10px] font-bold text-theme-muted uppercase">Reason *</label><textarea id="bm-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} placeholder="Why are these being marked?" /></div>
          <button onClick={build} className="rounded-xl border border-theme-muted py-2.5 text-sm font-medium text-theme-secondary hover:border-accent-500/30">Preview</button>
        </div>

        {preview.length > 0 && (
          <div className="mt-3">
            {reason.trim() && <p className="mb-2 text-xs text-theme-muted">Reason: {reason.trim()}</p>}
            <div className="max-h-40 space-y-1 overflow-y-auto">
              {preview.map((e) => <div key={`${e.guardId}-${e.shift}`} className="flex justify-between rounded-lg border border-theme-muted bg-surface-muted/40 px-3 py-2 text-xs text-theme-secondary"><span>{guardName(e.guardId)}</span><span>{siteName(e.siteId)} · {e.shift}</span></div>)}
            </div>
          </div>
        )}

        <div className="mt-5 flex gap-3">
          <button onClick={() => setBulkOpen(false)} className="flex-1 rounded-xl border border-theme-muted py-2.5 text-sm font-medium text-theme-secondary hover:bg-surface-overlay">Cancel</button>
          <button onClick={apply} disabled={preview.length === 0 || !reason.trim()} className="flex-1 rounded-xl bg-accent-500 py-2.5 text-sm font-medium text-white hover:bg-accent-400 disabled:opacity-40"><Check className="mr-1 inline h-4 w-4" /> Mark {preview.length} guard(s)</button>
        </div>
      </div>
    </div>
  );
}
