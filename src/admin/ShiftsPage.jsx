import { SEO } from '@/components/SEO';
import { useRoster } from '@/admin/shifts/useRoster';
import ShiftMigrationPanel from '@/admin/ShiftMigrationPanel';
import { ShiftsToolbar } from '@/admin/shifts/ShiftsToolbar';
import { SummaryCards } from '@/admin/shifts/SummaryCards';
import { Filters } from '@/admin/shifts/Filters';
import { WeekGrid } from '@/admin/shifts/WeekGrid';
import { DayView } from '@/admin/shifts/DayView';
import { MonthCalendar } from '@/admin/shifts/MonthCalendar';
import { HistoryTable } from '@/admin/shifts/HistoryTable';
import { EntryModal } from '@/admin/shifts/EntryModal';
import { TemplateModal } from '@/admin/shifts/TemplateModal';
import { AutoAssignModal } from '@/admin/shifts/AutoAssignModal';

export default function ShiftsPage() {
  // Temporary: one-time shift template migration (remove after migration).
  if (new URLSearchParams(window.location.search).get('migrate') === '1') {
    return <ShiftMigrationPanel />;
  }
  return <ShiftsRoster />;
}

function ShiftsRoster() {
  const r = useRoster();

  return (
    <div className="space-y-6">
      <SEO title="Shift Management — Admin" noIndex />
      <ShiftsToolbar r={r} />

      {r.notice && (
        <p className="rounded-xl border border-accent-500/30 bg-accent-500/10 px-4 py-2.5 text-xs text-accent-400">{r.notice}</p>
      )}

      <SummaryCards r={r} />
      <Filters r={r} />

      {r.loading ? (
        <div className="py-16 text-center"><div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent-500 border-t-transparent" /><p className="mt-4 text-sm text-theme-muted">Loading roster…</p></div>
      ) : r.error ? (
        <div className="py-16 text-center"><p className="text-sm text-danger-400">{r.error}</p></div>
      ) : (
        <>
          {r.customTemplates.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-400">
              <strong>Custom-day templates (not generated):</strong> {r.customTemplates.map((t) => t.name || t.id).join(', ')} — set their days to schedule them.
            </div>
          )}
          {r.view === 'week' && <WeekGrid r={r} />}
          {r.view === 'day' && <DayView r={r} />}
          {r.view === 'month' && <MonthCalendar r={r} />}
          {r.view === 'history' && <HistoryTable r={r} />}
        </>
      )}

      {r.entryModal && <EntryModal r={r} />}
      {r.templateModal && <TemplateModal r={r} />}
      {r.autoAssignOpen && <AutoAssignModal r={r} />}
    </div>
  );
}
