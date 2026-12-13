import { SEO } from '@/components/SEO';
import { useAttendance } from '@/admin/attendance/useAttendance';
import { AttendanceToolbar } from '@/admin/attendance/AttendanceToolbar';
import { SummaryCards } from '@/admin/attendance/SummaryCards';
import { Filters } from '@/admin/attendance/Filters';
import { TodayBoard } from '@/admin/attendance/TodayBoard';
import { Sheets } from '@/admin/attendance/Sheets';
import { HistoryTable } from '@/admin/attendance/HistoryTable';
import { ExceptionsQueue } from '@/admin/attendance/ExceptionsQueue';
import { LegacyTab } from '@/admin/attendance/LegacyTab';
import { AttendanceModal } from '@/admin/attendance/AttendanceModal';
import { BulkMarkModal } from '@/admin/attendance/BulkMarkModal';
import { SettingsModal } from '@/admin/attendance/SettingsModal';

export default function AttendancePage() {
  const a = useAttendance();

  return (
    <div className="space-y-6">
      <SEO title="Attendance — Admin" noIndex />
      <AttendanceToolbar a={a} />

      {a.notice && (
        <p className="rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-2.5 text-xs text-accent-400">{a.notice}</p>
      )}

      {a.view !== 'legacy' && (
        <>
          <SummaryCards a={a} />
          <Filters a={a} />
        </>
      )}

      {a.loading ? (
        <div className="py-16 text-center"><div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent-500 border-t-transparent" /><p className="mt-4 text-sm text-theme-muted">Loading attendance…</p></div>
      ) : a.error ? (
        <div className="py-16 text-center"><p className="text-sm text-danger-400">{a.error}</p></div>
      ) : (
        <>
          {a.view === 'today' && <TodayBoard a={a} />}
          {(a.view === 'daily' || a.view === 'monthly') && <Sheets a={a} />}
          {a.view === 'history' && <HistoryTable a={a} />}
          {a.view === 'exceptions' && <ExceptionsQueue a={a} />}
          {a.view === 'legacy' && <LegacyTab a={a} />}
        </>
      )}

      {a.entryModal && <AttendanceModal a={a} />}
      {a.bulkOpen && <BulkMarkModal a={a} />}
      {a.settingsOpen && <SettingsModal a={a} />}
    </div>
  );
}
