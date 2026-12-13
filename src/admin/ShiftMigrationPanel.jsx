/**
 * Temporary one-time migration panel for legacy `shifts` template docs.
 *
 * Dry-run (read-only) computes proposed roster fields for each template and
 * shows a review table + summary. Apply writes ONLY the new fields (merge),
 * never touching legacy fields. Removed after the migration completes.
 *
 * Access: /admin/shifts?migrate=1
 */
import { useState, useEffect, useCallback } from 'react';
import { Download, RefreshCw, AlertTriangle, Check } from 'lucide-react';
import { getShiftTemplates, getGuards, getSites } from '@/admin/AdminData';
import { updateDocument } from '@/firebase/services';
import { parseTimeRange, DAYS_MAP } from '@/admin/rosterUtils';
import { serverTimestamp } from 'firebase/firestore';
import { cn } from '@/utils/cn';

function findUnique(items, name) {
  const target = (name || '').trim().toLowerCase();
  if (!target) {return { id: null, status: 'unmatched' };}
  const matches = items.filter((it) => (it.name || '').trim().toLowerCase() === target);
  if (matches.length === 1) {return { id: matches[0].id, status: 'ok' };}
  if (matches.length === 0) {return { id: null, status: 'unmatched' };}
  return { id: null, status: 'ambiguous' };
}

function buildRows(templates, guards, sites) {
  return templates.map((t) => {
    if (t.migratedAt) {
      return {
        id: t.id, name: t.name, site: t.site, time: t.time, days: t.days,
        status: 'already', issues: [],
        guardId: t.guardId ?? null, siteId: t.siteId ?? null,
        startTime: t.startTime ?? null, endTime: t.endTime ?? null,
        dayOfWeek: t.dayOfWeek ?? [],
      };
    }

    const guard = findUnique(guards, t.name);
    const site = findUnique(sites, t.site);
    const range = parseTimeRange(t.time);
    const dayOfWeek = (t.days && DAYS_MAP[t.days]) || [];

    const issues = [];
    if (guard.status === 'unmatched') {issues.push('unmatched_guard');}
    if (guard.status === 'ambiguous') {issues.push('ambiguous_guard');}
    if (site.status === 'unmatched') {issues.push('unmatched_site');}
    if (site.status === 'ambiguous') {issues.push('ambiguous_site');}
    if (!range) {issues.push('unparseable_time');}
    if (t.days === 'Custom') {issues.push('custom_days');}

    return {
      id: t.id, name: t.name, site: t.site, time: t.time, days: t.days,
      status: issues.length ? 'attention' : 'ok',
      issues,
      guardId: guard.id, siteId: site.id,
      startTime: range ? range.startTime : null,
      endTime: range ? range.endTime : null,
      dayOfWeek,
    };
  });
}

const issueLabel = {
  unmatched_guard: 'Unmatched guard',
  ambiguous_guard: 'Ambiguous guard',
  unmatched_site: 'Unmatched site',
  ambiguous_site: 'Ambiguous site',
  unparseable_time: 'Unparseable time',
  custom_days: 'Custom days',
};

export default function ShiftMigrationPanel() {
  const [templates, setTemplates] = useState([]);
  const [guards, setGuards] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [t, g, s] = await Promise.all([getShiftTemplates(), getGuards(), getSites()]);
      setTemplates(t);
      setGuards(g);
      setSites(s);
    } catch (e) {
      setError(`Failed to load migration data: ${e?.message || e}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const rows = buildRows(templates, guards, sites);

  const counts = {
    total: rows.length,
    ok: rows.filter((r) => r.status === 'ok').length,
    attention: rows.filter((r) => r.status === 'attention').length,
    already: rows.filter((r) => r.status === 'already').length,
    unmatchedGuards: rows.filter((r) => r.issues.includes('unmatched_guard')).length,
    unmatchedSites: rows.filter((r) => r.issues.includes('unmatched_site')).length,
    unparseableTimes: rows.filter((r) => r.issues.includes('unparseable_time')).length,
    customDays: rows.filter((r) => r.issues.includes('custom_days')).length,
  };

  const guardName = (id) => guards.find((g) => g.id === id)?.name ?? '—';
  const siteName = (id) => sites.find((s) => s.id === id)?.name ?? '—';

  const handleDownloadBackup = () => {
    const data = templates.map((t) => ({ id: t.id, ...t }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shifts-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupDownloaded(true);
  };

  const handleApply = async () => {
    const targets = rows.filter((r) => r.status !== 'already');
    if (targets.length === 0) {
      setResult({ updated: 0, skipped: rows.length, failed: 0, errors: [] });
      return;
    }
    // eslint-disable-next-line no-alert
    const proceed = window.confirm(
      `Apply migration to ${targets.length} shift template(s)? This only adds new fields and never removes name, site, time, days, or shift.`,
    );
    if (!proceed) {return;}

    setApplying(true);
    let updated = 0;
    let failed = 0;
    const errors = [];
    for (const r of targets) {
      try {
        await updateDocument('shifts', r.id, {
          guardId: r.guardId,
          siteId: r.siteId,
          startTime: r.startTime,
          endTime: r.endTime,
          dayOfWeek: r.dayOfWeek,
          active: true,
          migratedAt: serverTimestamp(),
        });
        updated += 1;
      } catch (e) {
        failed += 1;
        errors.push({ id: r.id, error: e?.message || String(e) });
      }
    }
    setApplying(false);
    setResult({ updated, skipped: rows.filter((r) => r.status === 'already').length, failed, errors });
    await load();
  };

  const canApply = !loading && !applying && backupDownloaded;

  const badgeCls = (status) =>
    status === 'ok' ? 'bg-green-500/10 text-green-400'
    : status === 'attention' ? 'bg-amber-500/10 text-amber-400'
    : 'bg-neutral-500/10 text-neutral-400';

  const statusLabel = (status) =>
    status === 'ok' ? 'OK' : status === 'attention' ? 'Needs attention' : 'Already migrated';

  const matchBadge = (row, kind) => {
    const unmatched = kind === 'guard' ? 'unmatched_guard' : 'unmatched_site';
    const ambiguous = kind === 'guard' ? 'ambiguous_guard' : 'ambiguous_site';
    const id = kind === 'guard' ? row.guardId : row.siteId;
    const label = kind === 'guard' ? guardName(id) : siteName(id);
    if (row.status === 'already') {return <span className="text-xs text-theme-muted">{id ? label : '—'}</span>;}
    if (row.issues.includes(unmatched)) {return <span className="rounded-lg bg-danger-500/10 px-2 py-0.5 text-[10px] font-bold text-danger-400">Unmatched</span>;}
    if (row.issues.includes(ambiguous)) {return <span className="rounded-lg bg-danger-500/10 px-2 py-0.5 text-[10px] font-bold text-danger-400">Ambiguous</span>;}
    return <span className="rounded-lg bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-400">{label}</span>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-sans text-2xl font-bold tracking-[-0.02em] text-theme-primary">Shift Template Migration</h1>
          <p className="mt-1 text-sm text-theme-muted">One-time dry run of the legacy shift templates. Nothing is written until you download a backup and apply.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleDownloadBackup} className="flex items-center gap-2 rounded-xl border border-theme-muted px-4 py-2.5 text-sm text-theme-secondary transition-all hover:border-accent-500/30">
            <Download className="h-4 w-4" /> {backupDownloaded ? 'Backup downloaded' : 'Download backup (JSON)'}
          </button>
          <button onClick={handleApply} disabled={!canApply} className="flex items-center gap-2 rounded-xl bg-accent-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-400 disabled:pointer-events-none disabled:opacity-40">
            <Check className="h-4 w-4" /> {applying ? 'Applying…' : 'Apply migration'}
          </button>
        </div>
      </div>

      {!backupDownloaded && !loading && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-400">Download the backup (JSON) first to enable &quot;Apply migration&quot;.</p>
      )}

      {loading ? (
        <div className="py-16 text-center"><div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent-500 border-t-transparent" /><p className="mt-4 text-sm text-theme-muted">Loading shift templates…</p></div>
      ) : error ? (
        <div className="py-16 text-center"><AlertTriangle className="mx-auto h-10 w-10 text-danger-400" /><p className="mt-3 text-sm text-theme-muted">{error}</p><button onClick={load} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-theme-muted px-4 py-2 text-sm font-medium text-theme-secondary transition-all hover:border-accent-500/30"><RefreshCw className="h-4 w-4" /> Retry</button></div>
      ) : rows.length === 0 ? (
        <div className="py-16 text-center"><AlertTriangle className="mx-auto h-10 w-10 text-theme-muted" /><p className="mt-3 text-sm text-theme-muted">No shift templates found.</p></div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: 'Total', value: counts.total, color: 'text-theme-primary' },
              { label: 'OK', value: counts.ok, color: 'text-green-400' },
              { label: 'Needs attention', value: counts.attention, color: 'text-amber-400' },
              { label: 'Already migrated', value: counts.already, color: 'text-neutral-400' },
              { label: 'Unmatched guards', value: counts.unmatchedGuards, color: 'text-danger-400' },
              { label: 'Unmatched sites', value: counts.unmatchedSites, color: 'text-danger-400' },
              { label: 'Unparseable times', value: counts.unparseableTimes, color: 'text-danger-400' },
              { label: 'Custom days', value: counts.customDays, color: 'text-amber-400' },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-theme-muted bg-surface-raised p-3 text-center">
                <p className={`font-sans text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[10px] text-theme-muted uppercase tracking-wider">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-theme-muted">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-theme-muted bg-surface-muted/40">
                <tr>
                  <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Template</th>
                  <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Guard</th>
                  <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Site</th>
                  <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Start – End</th>
                  <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Weekdays</th>
                  <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-theme-muted transition-colors hover:bg-surface-muted/40">
                    <td className="px-4 py-3">
                      <p className="font-medium text-theme-primary">{r.name || '—'}</p>
                      <p className="text-[10px] text-theme-muted">{r.site} · {r.time} · {r.days}</p>
                    </td>
                    <td className="px-4 py-3">{matchBadge(r, 'guard')}</td>
                    <td className="px-4 py-3">{matchBadge(r, 'site')}</td>
                    <td className="px-4 py-3">
                      {r.status === 'already' ? (
                        <span className="text-xs text-theme-muted">{r.startTime && r.endTime ? `${r.startTime} – ${r.endTime}` : '—'}</span>
                      ) : r.startTime && r.endTime ? (
                        <span className="font-mono text-xs text-theme-secondary">{r.startTime} – {r.endTime}</span>
                      ) : (
                        <span className="rounded-lg bg-danger-500/10 px-2 py-0.5 text-[10px] font-bold text-danger-400">Unparseable</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.dayOfWeek.length > 0 ? (
                        <span className="font-mono text-xs text-theme-secondary">{r.dayOfWeek.join(', ')}</span>
                      ) : r.status === 'already' ? (
                        <span className="text-xs text-theme-muted">—</span>
                      ) : (
                        <span className="rounded-lg bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-400">Custom · needs days</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-lg px-2 py-0.5 text-[10px] font-bold', badgeCls(r.status))}>{statusLabel(r.status)}</span>
                      {r.issues.length > 0 && (
                        <p className="mt-1 text-[9px] text-theme-muted">{r.issues.map((i) => issueLabel[i]).join(' · ')}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {result && (
        <div className="rounded-2xl border border-theme-muted bg-surface-raised p-5">
          <h2 className="font-sans text-lg font-semibold text-theme-primary">Migration result</h2>
          <p className="mt-2 text-sm text-theme-muted">
            Updated <span className="font-bold text-green-400">{result.updated}</span> · Skipped (already migrated) <span className="font-bold text-neutral-400">{result.skipped}</span> · Failed <span className="font-bold text-danger-400">{result.failed}</span>
          </p>
          {result.errors.length > 0 && (
            <ul className="mt-3 space-y-1">
              {result.errors.map((e) => (
                <li key={e.id} className="text-xs text-danger-400">{e.id}: {e.error}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
