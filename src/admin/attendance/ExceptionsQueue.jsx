import { Check, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { ATT_STATUS_COLORS, ATT_STATUS_LABELS } from '@/admin/attendanceUtils';
import { fmtDate } from '@/admin/shifts/meta';

export function ExceptionsQueue({ a }) {
  const { attendance, guardName, siteName, fmtTs, approve, reject } = a;
  const queue = attendance.filter((r) => r.flags?.needsReview);
  return (
    <div className="space-y-3">
      <p className="text-sm text-theme-muted">{queue.length} record(s) need review</p>
      {queue.length === 0 ? (
        <div className="rounded-2xl border border-theme-muted bg-surface-raised p-10 text-center text-sm text-theme-muted">No records need review.</div>
      ) : (
        <div className="space-y-2">
          {queue.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-theme-muted bg-surface-raised p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-theme-primary">{guardName(r.guardId)} · {siteName(r.siteId)}</p>
                <p className="text-xs text-theme-muted">{fmtDate(r.date)} · {r.shift} · in {fmtTs(r.clockIn)} · out {fmtTs(r.clockOut)}{r.flags?.autoClosed ? ' · auto-closed' : ''}</p>
                {Array.isArray(r.history) && r.history.length > 0 && (
                  <p className="mt-1 text-[10px] text-theme-muted">Last change: {r.history[r.history.length - 1].reason || '—'}</p>
                )}
              </div>
              <span className={cn('rounded-lg px-2 py-0.5 text-[10px] font-bold', ATT_STATUS_COLORS[r.status] || 'bg-surface-muted/40 text-theme-muted')}>{ATT_STATUS_LABELS[r.status] || r.status}</span>
              <div className="flex gap-2">
                <button onClick={() => approve(r)} className="flex items-center gap-1 rounded-lg bg-green-500/10 px-3 py-1.5 text-xs font-medium text-green-400 hover:bg-green-500/20"><Check className="h-3.5 w-3.5" /> Approve</button>
                <button onClick={() => reject(r)} className="flex items-center gap-1 rounded-lg bg-danger-500/10 px-3 py-1.5 text-xs font-medium text-danger-400 hover:bg-danger-500/20"><X className="h-3.5 w-3.5" /> Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
