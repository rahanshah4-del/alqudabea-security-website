import { ChevronLeft, ChevronRight, Plus, RefreshCw, Download, Printer, Copy } from 'lucide-react';
import { cn } from '@/utils/cn';
import { addDays } from '@/utils/date';
import { fmtDate, fmtMonth } from './meta';

const VIEWS = [
  { id: 'week', label: 'Week' },
  { id: 'day', label: 'Day' },
  { id: 'month', label: 'Month' },
  { id: 'history', label: 'History' },
];

export function ShiftsToolbar({ r }) {
  const { view, setView, goToday, prevWeek, nextWeek, prevMonth, nextMonth, weekStart, month, today, selectedDate, setSelectedDate, openTemplateModal, openEntryModal, openAutoAssign, copyLastWeek, exportCsv, printView } = r;

  let onPrev = prevWeek;
  let onNext = nextWeek;
  let label = `${fmtDate(weekStart)} — ${fmtDate(addDays(weekStart, 6))}`;
  if (view === 'day') {
    onPrev = () => setSelectedDate(addDays(selectedDate || today, -1));
    onNext = () => setSelectedDate(addDays(selectedDate || today, 1));
    label = fmtDate(selectedDate || today);
  } else if (view === 'month') {
    onPrev = prevMonth;
    onNext = nextMonth;
    label = fmtMonth(month);
  } else if (view === 'history') {
    label = 'History';
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-sans text-2xl font-bold tracking-[-0.02em] text-theme-primary">Shift Management</h1>
          <p className="mt-1 text-sm text-theme-muted">Guard roster &amp; scheduling</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={copyLastWeek} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30" title="Copy last week to this week"><Copy className="h-4 w-4" /> Copy last week</button>
          <button onClick={exportCsv} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30" title="Export CSV"><Download className="h-4 w-4" /></button>
          <button onClick={printView} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30" title="Print"><Printer className="h-4 w-4" /></button>
          <button onClick={openAutoAssign} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30"><RefreshCw className="h-4 w-4" /> Auto Assign</button>
          <button onClick={() => openTemplateModal(null)} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30"><Plus className="h-4 w-4" /> Add Template</button>
          <button onClick={() => openEntryModal(null)} className="flex items-center gap-2 rounded-xl bg-accent-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-400"><Plus className="h-4 w-4" /> Add Entry</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-theme-muted bg-surface-raised px-4 py-3">
        <div className="flex gap-2">
          {VIEWS.map((v) => (
            <button key={v.id} onClick={() => setView(v.id)} className={cn('rounded-xl px-4 py-2 text-sm font-medium transition-all', view === v.id ? 'bg-accent-500/10 text-accent-400' : 'text-theme-muted hover:text-theme-primary')}>{v.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onPrev} className="rounded-lg p-1 text-theme-muted transition-colors hover:text-theme-primary" aria-label="Previous"><ChevronLeft className="h-5 w-5" /></button>
          <span className="font-sans text-sm font-semibold text-theme-primary">{label}</span>
          <button onClick={onNext} className="rounded-lg p-1 text-theme-muted transition-colors hover:text-theme-primary" aria-label="Next"><ChevronRight className="h-5 w-5" /></button>
          <button onClick={goToday} className="rounded-xl border border-theme-muted px-3 py-1.5 text-xs text-theme-secondary transition-all hover:border-accent-500/30">Today</button>
          <input type="date" value={selectedDate || today} onChange={(e) => { setSelectedDate(e.target.value); setView('day'); }} className="rounded-xl border border-theme-muted bg-surface-muted/40 px-3 py-1.5 text-xs text-theme-primary focus:border-accent-500 focus:outline-none" aria-label="Pick a date" />
        </div>
      </div>
    </div>
  );
}
