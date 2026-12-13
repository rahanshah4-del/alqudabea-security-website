import { Search } from 'lucide-react';
import { statusLabels } from '@/admin/rosterUtils';
import { SHIFT_META, SHIFT_ORDER, STATUS_OPTIONS } from './meta';

const selectCls = 'rounded-xl border border-theme-muted bg-surface-raised px-3 py-2 text-xs text-theme-secondary focus:border-accent-500 focus:outline-none';

export function Filters({ r }) {
  const { search, setSearch, fGuard, setFGuard, guards, fSite, setFSite, sites, fShift, setFShift, fStatus, setFStatus, fConflictsOnly, setFConflictsOnly } = r;
  return (
    <div className="flex flex-wrap gap-3">
      <div className="relative min-w-[200px] flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-theme-muted" />
        <input type="text" placeholder="Search guard, site, or date…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-xl border border-theme-muted bg-surface-raised py-2.5 pl-10 pr-4 text-sm text-theme-primary placeholder:text-theme-muted focus:border-accent-500 focus:outline-none" />
      </div>
      <select value={fGuard} onChange={(e) => setFGuard(e.target.value)} className={selectCls} aria-label="Filter by guard">
        <option value="">All guards</option>
        {guards.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
      <select value={fSite} onChange={(e) => setFSite(e.target.value)} className={selectCls} aria-label="Filter by site">
        <option value="">All sites</option>
        {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select value={fShift} onChange={(e) => setFShift(e.target.value)} className={selectCls} aria-label="Filter by shift">
        <option value="">All shifts</option>
        {SHIFT_ORDER.map((s) => <option key={s} value={s}>{SHIFT_META[s].label}</option>)}
      </select>
      <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className={selectCls} aria-label="Filter by status">
        <option value="">All statuses</option>
        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}
      </select>
      <label className="flex items-center gap-2 rounded-xl border border-theme-muted bg-surface-raised px-3 py-2 text-xs text-theme-secondary">
        <input type="checkbox" checked={fConflictsOnly} onChange={(e) => setFConflictsOnly(e.target.checked)} className="h-3.5 w-3.5 accent-[#D4AF37]" />
        Conflicts only
      </label>
    </div>
  );
}
