import { cn } from '@/utils/cn';
import { shiftStartEndEpochMs } from '@/admin/attendanceUtils';
import { SHIFT_META, SHIFT_ORDER } from '@/admin/shifts/meta';

export function TodayBoard({ a }) {
  const { rosterEntries, attendance, today, nowMs, settings, guardName, siteName, clockIn, clockOut, derive, genExpected } = a;

  const expected = genExpected(rosterEntries, today);
  const recFor = (guardId, shift) => attendance.find((r) => r.id === `${guardId}__${today}__${shift}`);

  // group by site
  const bySite = new Map();
  for (const e of expected) {
    const key = e.siteId || 'none';
    if (!bySite.has(key)) { bySite.set(key, []); }
    bySite.get(key).push(e);
  }

  const statusOf = (e) => {
    const rec = recFor(e.guardId, e.shift);
    const { start, end } = shiftStartEndEpochMs(e.date, e.startTime, e.endTime);
    return derive(rec || {}, start, end, settings.graceMinutes, nowMs);
  };

  const colorOf = (s) => ({ present: 'text-green-400', late: 'text-amber-400', absent: 'text-danger-400', expected: 'text-theme-muted', on_leave: 'text-blue-400', half_day: 'text-cyan-400', early_leave: 'text-orange-400' }[s] || 'text-theme-muted');

  return (
    <div className="space-y-4">
      {expected.length === 0 ? (
        <div className="rounded-2xl border border-theme-muted bg-surface-raised p-10 text-center text-sm text-theme-muted">No roster entries expected today.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...bySite.entries()].map(([siteId]) => (
            <div key={siteId} className="rounded-2xl border border-theme-muted bg-surface-raised p-4">
              <p className="mb-3 font-sans text-sm font-semibold text-theme-primary">{siteId === 'none' ? 'Unassigned site' : siteName(siteId)}</p>
              {SHIFT_ORDER.map((shift) => {
                const rows = bySite.get(siteId)?.filter((e) => e.shift === shift) || [];
                if (rows.length === 0) { return null; }
                const M = SHIFT_META[shift];
                const Icon = M.icon;
                const present = rows.filter((e) => ['present', 'late'].includes(statusOf(e))).length;
                const late = rows.filter((e) => statusOf(e) === 'late').length;
                const absent = rows.filter((e) => statusOf(e) === 'absent').length;
                return (
                  <div key={shift} className="mb-2 rounded-xl border border-theme-muted bg-surface-muted/30 p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-theme-secondary"><Icon className={cn('h-3.5 w-3.5', M.color)} />{M.label}</span>
                      <span className="text-[10px] text-theme-muted">{present}/{rows.length} present{late > 0 ? ` · ${late} late` : ''}{absent > 0 ? ` · ${absent} absent` : ''}</span>
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {rows.map((e) => {
                        const s = statusOf(e);
                        return (
                          <div key={`${e.guardId}-${e.shift}`} className="flex items-center justify-between text-xs">
                            <span className="text-theme-secondary">{guardName(e.guardId)}</span>
                            <span className={cn('font-medium', colorOf(s))}>{s === 'expected' ? 'Expected' : s.replace('_', ' ')}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Quick clock actions */}
      <div className="rounded-2xl border border-theme-muted bg-surface-raised p-5">
        <h2 className="mb-4 font-sans text-sm font-semibold text-theme-primary">Quick Clock Actions (expected today)</h2>
        {expected.length === 0 ? (
          <p className="text-sm text-theme-muted">No guards expected today.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {expected.map((e) => {
              const rec = recFor(e.guardId, e.shift);
              const isIn = !!rec?.clockIn;
              const isOut = !!rec?.clockOut;
              return (
                <div key={`${e.guardId}-${e.shift}`} className="flex items-center justify-between rounded-xl border border-theme-muted bg-surface-muted/40 p-4">
                  <div>
                    <p className="text-sm font-medium text-theme-primary">{guardName(e.guardId)}</p>
                    <p className="text-[10px] text-theme-muted">{siteName(e.siteId)} · {e.startTime}–{e.endTime}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => clockIn(e.guardId, e.date, e.shift, e.id, e.siteId, e.startTime, e.endTime)} disabled={isIn} className={cn('rounded-lg px-3 py-1.5 text-[10px] font-bold transition-all', isIn ? 'bg-green-500/10 text-green-400' : 'bg-green-500 text-white hover:bg-green-400')}>IN</button>
                    <button onClick={() => clockOut(rec)} disabled={!isIn || isOut} className={cn('rounded-lg px-3 py-1.5 text-[10px] font-bold transition-all', isOut ? 'bg-blue-500/10 text-blue-400' : isIn ? 'bg-blue-500 text-white hover:bg-blue-400' : 'bg-surface-muted/40 text-theme-muted')}>OUT</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
