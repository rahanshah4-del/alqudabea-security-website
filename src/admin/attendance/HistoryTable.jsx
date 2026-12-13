import { cn } from '@/utils/cn';
import { ATT_STATUS_COLORS, ATT_STATUS_LABELS } from '@/admin/attendanceUtils';
import { fmtDateShort } from '@/admin/shifts/meta';

export function HistoryTable({ a }) {
  const { filteredRecords, guardName, siteName, fmtTs } = a;
  const show = filteredRecords.slice(0, 200);
  return (
    <div className="overflow-x-auto rounded-2xl border border-theme-muted">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-theme-muted bg-surface-muted/40">
          <tr>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Date</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Guard</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Site</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Shift</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">In</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Out</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Worked</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Status</th>
          </tr>
        </thead>
        <tbody>
          {show.map((r) => {
            const status = r.status || (r.clockIn ? 'present' : 'expected');
            const worked = r.workedMinutes != null ? `${Math.floor(r.workedMinutes / 60)}h ${r.workedMinutes % 60}m` : '—';
            return (
              <tr key={r.id} className="border-b border-theme-muted transition-colors hover:bg-surface-muted/40">
                <td className="px-3 py-3 text-theme-secondary">{fmtDateShort(r.date)}</td>
                <td className="px-3 py-3 font-medium text-theme-primary">{guardName(r.guardId)}</td>
                <td className="px-3 py-3 text-theme-secondary">{siteName(r.siteId)}</td>
                <td className="px-3 py-3 text-theme-secondary">{r.shift}</td>
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{fmtTs(r.clockIn)}</td>
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{fmtTs(r.clockOut)}</td>
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{worked}</td>
                <td className="px-3 py-3"><span className={cn('rounded-lg px-2 py-0.5 text-[10px] font-bold', ATT_STATUS_COLORS[status] || 'bg-surface-muted/40 text-theme-muted')}>{ATT_STATUS_LABELS[status] || status}</span></td>
              </tr>
            );
          })}
          {show.length === 0 && <tr><td colSpan={8} className="px-3 py-10 text-center text-sm text-theme-muted">No attendance records match your filters.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
