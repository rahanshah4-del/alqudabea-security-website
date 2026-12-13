export function LegacyTab({ a }) {
  const { legacy } = a;
  return (
    <div className="space-y-3">
      <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-400">These are older read-only attendance records (pre-migration). They are not editable and are kept for reference only.</p>
      <div className="overflow-x-auto rounded-2xl border border-theme-muted">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-theme-muted bg-surface-muted/40">
            <tr>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Name</th>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Clock In</th>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Clock Out</th>
              <th className="px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-theme-muted">Status</th>
            </tr>
          </thead>
          <tbody>
            {legacy.map((r) => (
              <tr key={r.id} className="border-b border-theme-muted transition-colors hover:bg-surface-muted/40">
                <td className="px-3 py-3 font-medium text-theme-primary">{r.name || r.guardId || '—'}</td>
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{r.timeIn || '—'}</td>
                <td className="px-3 py-3 font-mono text-xs text-theme-secondary">{r.timeOut || '—'}</td>
                <td className="px-3 py-3 text-theme-secondary">{r.status || '—'}</td>
              </tr>
            ))}
            {legacy.length === 0 && <tr><td colSpan={4} className="px-3 py-10 text-center text-sm text-theme-muted">No legacy records.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
