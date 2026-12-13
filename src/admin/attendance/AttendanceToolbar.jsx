import { ChevronLeft, ChevronRight, Plus, Download, Printer, Settings, RefreshCw } from 'lucide-react';
import { cn } from '@/utils/cn';
import { addDays } from '@/utils/date';
import { fmtDate, fmtMonth } from '@/admin/shifts/meta';

const VIEWS = [
  { id: 'today', label: 'Today' },
  { id: 'daily', label: 'Daily' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'history', label: 'History' },
  { id: 'exceptions', label: 'Exceptions' },
  { id: 'legacy', label: 'Legacy' },
];

export function AttendanceToolbar({ a }) {
  const { view, setView, selectedDate, setSelectedDate, month, setMonth, today, exportCsv, printView, setSettingsOpen, setEntryModal, setBulkOpen, runAuto, autoResult } = a;

  const shiftMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };

  let onPrev; let onNext; let label;
  if (view === 'daily') { onPrev = () => setSelectedDate(addDays(selectedDate || today, -1)); onNext = () => setSelectedDate(addDays(selectedDate || today, 1)); label = fmtDate(selectedDate || today); }
  else if (view === 'monthly') { onPrev = () => setMonth(shiftMonth(month, -1)); onNext = () => setMonth(shiftMonth(month, 1)); label = fmtMonth(month); }
  else { onPrev = () => {}; onNext = () => {}; label = view === 'today' ? fmtDate(today) : view === 'legacy' ? 'Legacy records' : 'History'; }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-sans text-2xl font-bold tracking-[-0.02em] text-theme-primary">Attendance &amp; Time Tracking</h1>
          <p className="mt-1 text-sm text-theme-muted">Manual and automatic time tracking</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {autoResult && (
            <span className="flex items-center gap-1 rounded-xl border border-accent-500/30 bg-accent-500/5 px-3 py-2 text-xs text-accent-400">Auto rules: {autoResult.created} created, {autoResult.marked} marked</span>
          )}
          <button onClick={runAuto} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30" title="Run auto rules now"><RefreshCw className="h-4 w-4" /> Run auto</button>
          <button onClick={exportCsv} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30" title="Export CSV"><Download className="h-4 w-4" /></button>
          <button onClick={printView} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30" title="Print"><Printer className="h-4 w-4" /></button>
          <button onClick={() => setSettingsOpen(true)} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30" title="Settings"><Settings className="h-4 w-4" /></button>
          <button onClick={() => setBulkOpen(true)} className="flex items-center gap-2 rounded-xl border border-theme-muted px-3 py-2 text-sm text-theme-secondary transition-all hover:border-accent-500/30">Bulk Mark</button>
          <button onClick={() => setEntryModal({ mode: 'add', initial: null })} className="flex items-center gap-2 rounded-xl bg-accent-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-400"><Plus className="h-4 w-4" /> Add Entry</button>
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
          {view !== 'legacy' && <button onClick={() => { setSelectedDate(null); setMonth(today.slice(0, 7)); setView('today'); }} className="rounded-xl border border-theme-muted px-3 py-1.5 text-xs text-theme-secondary transition-all hover:border-accent-500/30">Today</button>}
          {(view === 'daily') && <input type="date" value={selectedDate || today} onChange={(e) => setSelectedDate(e.target.value)} className="rounded-xl border border-theme-muted bg-surface-muted/40 px-3 py-1.5 text-xs text-theme-primary focus:border-accent-500 focus:outline-none" aria-label="Pick a date" />}
        </div>
      </div>
    </div>
  );
}
