import { cn } from '@/utils/cn';
import { ATT_STATUS_COLORS, ATT_STATUS_LABELS } from '@/admin/attendanceUtils';
import { shiftStartEndEpochMs } from '@/admin/attendanceUtils';
import { fmtDate, fmtDateShort } from '@/admin/shifts/meta';

function DailySheet({ a }) {
  const { selectedDate, today, attendance, rosterEntries, guardName, siteName, fmtTs, nowMs, settings, derive, genExpected } = a;
  const date = selectedDate || today;
  const recs = attendance.filter((r) => r.date === date);
  const expected = genExpected(rosterEntries, date);
  // include expected guards with no record
  const all = [...recs];
  for (const e of expected) { if (!recs.find((r) => r.id === `${e.guardId}__${date}__${e.shift}`)) { all.push({ id: `${e.guardId}__${date}__${e.shift}`, date, guardId: e.guardId, siteId: e.siteId, shift: e.shift, _expected: true, startTime: e.startTime, endTime: e.endTime }); } }

  return (
    <div className="overflow-x-auto rounded-2xl border border-theme-muted">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-theme-muted bg-surface-muted/40">
          <tr>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Guard</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Site</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Shift</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">In</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Out</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Status</th>
          </tr>
        </thead>
        <tbody>
          {all.map((r) => {
            const status = r._expected ? derive({}, shiftStartEndEpochMs(r.date, r.startTime, r.endTime).start, shiftStartEndEpochMs(r.date, r.startTime, r.endTime).end, settings.graceMinutes, nowMs) : (r.status || (r.clockIn ? 'present' : 'expected'));
            const st = r._expected && status === 'expected' ? 'expected' : status;
            return (
              <tr key={r.id} className="border-b border-theme-muted transition-colors hover:bg-surface-muted/40">
                <td className="px-3 py-3 font-medium text-theme-primary">{guardName(r.guardId)}</td>
                <td className="px-3 py-3 text-theme-secondary">{siteName(r.siteId)}</td>
                <td className="px-3 py-3 text-theme-secondary">{r.shift}</td>
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{fmtTs(r.clockIn)}</td>
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{fmtTs(r.clockOut)}</td>
                <td className="px-3 py-3"><span className={cn('rounded-lg px-2 py-0.5 text-[10px] font-bold', ATT_STATUS_COLORS[st] || 'bg-surface-muted/40 text-theme-muted')}>{st === 'expected' ? 'Expected' : (ATT_STATUS_LABELS[st] || st)}</span></td>
              </tr>
            );
          })}
          {all.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-sm text-theme-muted">No attendance for {fmtDate(date)}.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function MonthlySheet({ a }) {
  const { month, rangeRecords, guardName } = a;
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  // guardId -> { date -> record }
  const byGuard = new Map();
  for (const r of rangeRecords) {
    if (!byGuard.has(r.guardId)) { byGuard.set(r.guardId, {}); }
    byGuard.get(r.guardId)[r.date] = r;
  }
  const guards = [...byGuard.keys()];
  const letter = (r) => { if (!r) { return ''; } if (r.status === 'absent') { return 'A'; } if (r.status === 'on_leave') { return 'L'; } if (r.clockIn) { return (r.lateMinutes || 0) > 0 ? 'L' : 'P'; } return '·'; };
  const color = (r) => { if (!r) { return 'text-theme-muted'; } if (r.status === 'absent') { return 'text-danger-400'; } if (r.status === 'on_leave') { return 'text-blue-400'; } return (r.lateMinutes || 0) > 0 ? 'text-amber-400' : 'text-green-400'; };
  const totals = (recs) => { let h = 0; let a = 0; for (const d in recs) { const r = recs[d]; if (r.status === 'absent') { a++; } if (r.workedMinutes) { h += r.workedMinutes; } } return { h: Math.round((h / 60) * 10) / 10, a }; };

  return (
    <div className="overflow-x-auto rounded-2xl border border-theme-muted">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-theme-muted bg-surface-muted/40">
          <tr>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Guard</th>
            {Array.from({ length: days }, (_, i) => <th key={i} className="px-1 py-3 text-center font-mono text-[9px] text-theme-muted">{i + 1}</th>)}
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Hours</th>
            <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Absent</th>
          </tr>
        </thead>
        <tbody>
          {guards.map((gid) => {
            const recs = byGuard.get(gid);
            const t = totals(recs);
            return (
              <tr key={gid} className="border-b border-theme-muted transition-colors hover:bg-surface-muted/40">
                <td className="px-3 py-3 font-medium text-theme-primary">{guardName(gid)}</td>
                {Array.from({ length: days }, (_, i) => { const d = `${month}-${String(i + 1).padStart(2, '0')}`; const r = recs[d]; return <td key={i} className={cn('px-1 py-3 text-center text-[10px] font-bold', color(r))}>{letter(r)}</td>; })}
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{t.h}h</td>
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{t.a}</td>
              </tr>
            );
          })}
          {guards.length === 0 && <tr><td colSpan={days + 3} className="px-3 py-10 text-center text-sm text-theme-muted">No attendance in {fmtDateShort(`${month}-01`).split(',')[1] || month}.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function Sheets({ a }) {
  return a.view === 'daily' ? <DailySheet a={a} /> : <MonthlySheet a={a} />;
}
