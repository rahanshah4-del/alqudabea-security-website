/**
 * Pure roster-domain logic for the guard roster system.
 *
 * Recurrence expansion, validation, coverage, and conflict detection — all
 * pure and side-effect free. No React, Firebase, or I/O. Imported by the
 * admin UI and directly unit-testable with Node.
 */
import { dateRange, weekdayIndex, toMinutes, addDays } from '../utils/date.js';

// ── Recurrence ────────────────────────────────────────────

/**
 * Map of legacy `days` labels to weekday indices (0 = Sunday … 6 = Saturday).
 * 'Custom' maps to [] — such templates never expand to dates until their
 * specific days are set (see isCustomTemplate).
 */
export const DAYS_MAP = {
  'Sun-Thu': [0, 1, 2, 3, 4],
  'Mon-Sat': [1, 2, 3, 4, 5, 6],
  'Sun-Sat': [0, 1, 2, 3, 4, 5, 6],
  Custom: [],
};

/**
 * Resolve a template to its weekday indices.
 * Prefers an explicit `dayOfWeek` array (post-migration); falls back to the
 * legacy `days` label. Unknown labels and 'Custom' resolve to [].
 */
export function templateDays(template) {
  if (Array.isArray(template?.dayOfWeek)) {return template.dayOfWeek;}
  const days = template?.days;
  if (typeof days === 'string' && days in DAYS_MAP) {return DAYS_MAP[days];}
  return [];
}

/**
 * True when a template has no resolvable recurring days (e.g. 'Custom').
 * The UI uses this to surface a "set the days" warning instead of generating.
 */
export function isCustomTemplate(template) {
  return templateDays(template).length === 0;
}

/**
 * Expand a recurring template into concrete 'YYYY-MM-DD' dates within
 * [start, end] inclusive. Returns [] for custom/empty templates.
 */
export function expandTemplateToDates(template, start, end) {
  const days = templateDays(template);
  if (days.length === 0) {return [];}
  const dates = [];
  for (const date of dateRange(start, end)) {
    if (days.includes(weekdayIndex(date))) {dates.push(date);}
  }
  return dates;
}

// ── Time parsing & intervals ──────────────────────────────

/**
 * Parse '06:00 - 14:00' into { startTime, endTime }, normalized to 'HH:MM'.
 * Accepts hyphen / en-dash / em-dash separators. Returns null when
 * unparseable or when either side is not a valid 24h time.
 */
export function parseTimeRange(range) {
  if (typeof range !== 'string') {return null;}
  const parts = range.split(/[-–—]/).map((s) => s.trim());
  if (parts.length !== 2) {return null;}
  const startTime = normalizeTime(parts[0]);
  const endTime = normalizeTime(parts[1]);
  if (!startTime || !endTime) {return null;}
  return { startTime, endTime };
}

function normalizeTime(str) {
  if (typeof str !== 'string') {return null;}
  const m = str.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) {return null;}
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) {return null;}
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function dayIndex(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/**
 * Absolute interval for a roster entry, in minutes from a fixed epoch day.
 * Overnight: when endTime < startTime the end lands the next day.
 * Returns { start, end, overnight }. Assumes valid 'HH:MM' times.
 */
export function entryInterval(entry) {
  const base = dayIndex(entry.date) * 1440;
  const start = toMinutes(entry.startTime);
  const end = toMinutes(entry.endTime);
  const overnight = Number.isFinite(end) && Number.isFinite(start) && end < start;
  return {
    start: base + start,
    end: base + end + (overnight ? 1440 : 0),
    overnight,
  };
}

function intervalsOverlap(a, b) {
  return a.start < b.end && b.start < a.end;
}

/**
 * Effective end label for an entry: "date endTime". For an overnight shift
 * (endTime < startTime) the end lands the next day, so the date is +1.
 */
function endLabel(entry) {
  const overnight = toMinutes(entry.endTime) < toMinutes(entry.startTime);
  const date = overnight ? addDays(entry.date, 1) : entry.date;
  return `${date} ${entry.endTime}`;
}

// ── Validation ────────────────────────────────────────────

export const MIN_REST_HOURS = 8;

/**
 * Validate a prospective roster entry against existing entries and the
 * guard/site records. Returns an array of issues:
 *   { code, level: 'error' | 'warning', message }
 *
 * `existingEntries` should NOT include the entry being edited.
 */
export function validateEntry(entry, existingEntries = [], guard = null, site = null, options = {}) {
  const minRestHours = options.minRestHours ?? MIN_REST_HOURS;
  const issues = [];
  const name = guard?.name ?? entry.guardId ?? 'Guard';

  if (guard) {
    if (guard.status === 'Leave') {
      issues.push({ code: 'guard_leave', level: 'error', message: `Guard ${name} is on Leave and cannot be assigned.` });
    } else if (guard.status === 'Off Duty') {
      issues.push({ code: 'guard_off_duty', level: 'warning', message: `Guard ${name} is Off Duty — assign anyway?` });
    }
  }

  if (site && site.status !== 'Active') {
    issues.push({ code: 'site_inactive', level: 'warning', message: `Site ${site.name} is ${site.status}.` });
  }

  const start = toMinutes(entry.startTime);
  const end = toMinutes(entry.endTime);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    issues.push({ code: 'invalid_time', level: 'error', message: 'Enter a valid time (HH:MM).' });
    return issues;
  }

  if (end === start) {
    issues.push({ code: 'zero_duration', level: 'error', message: 'End time must be different from start time.' });
    return issues;
  }

  const candidate = entryInterval(entry);
  const guardEntries = existingEntries.filter((e) => e.guardId === entry.guardId);

  for (const other of guardEntries) {
    const iv = entryInterval(other);
    if (intervalsOverlap(candidate, iv)) {
      issues.push({
        code: 'overlap',
        level: 'error',
        message: `Guard ${name} is already scheduled on ${other.date} ${other.startTime}–${other.endTime} (overlap).`,
      });
    }
  }

  const rest = minRestViolation(entry, candidate, guardEntries, minRestHours);
  if (rest) {
    issues.push({
      code: 'min_rest',
      level: 'error',
      message: `Guard ${name} has only ${rest.restHours}h rest between ${rest.prev} and ${rest.next}. Minimum rest is ${minRestHours}h.`,
    });
  }

  return issues;
}

function minRestViolation(entry, candidate, guardEntries, minRestHours) {
  const minRestMin = minRestHours * 60;
  let best = null;
  for (const other of guardEntries) {
    const iv = entryInterval(other);
    if (iv.end <= candidate.start) {
      const gap = candidate.start - iv.end;
      if (gap < minRestMin) {
        const rec = { restMinutes: gap, prev: endLabel(other), next: `${entry.date} ${entry.startTime}` };
        if (!best || gap < best.restMinutes) {best = rec;}
      }
    } else if (iv.start >= candidate.end) {
      const gap = iv.start - candidate.end;
      if (gap < minRestMin) {
        const rec = { restMinutes: gap, prev: endLabel(entry), next: `${other.date} ${other.startTime}` };
        if (!best || gap < best.restMinutes) {best = rec;}
      }
    }
  }
  if (!best) {return null;}
  return { restHours: formatRestHours(best.restMinutes), prev: best.prev, next: best.next };
}

function formatRestHours(minutes) {
  const h = minutes / 60;
  return Number.isInteger(h) ? String(h) : h.toFixed(1);
}

// ── Coverage ──────────────────────────────────────────────

export const MIN_PER_SHIFT_DEFAULT = 1;
export const SHIFT_TYPES = ['morning', 'evening', 'night'];

/**
 * Coverage for a site on a single date, against site.minPerShift
 * (default 1 per shift). Returns
 * { morning|evening|night: { scheduled, required, met } }.
 */
export function siteCoverage(entries, site, date) {
  const min = site?.minPerShift || {};
  const siteEntries = entries.filter(
    (e) => e.siteId === site?.id && e.date === date && e.status !== 'cancelled',
  );
  const counts = { morning: 0, evening: 0, night: 0 };
  for (const e of siteEntries) {
    if (SHIFT_TYPES.includes(e.shift)) {counts[e.shift] += 1;}
  }
  const out = {};
  for (const shift of SHIFT_TYPES) {
    const required = min[shift] ?? MIN_PER_SHIFT_DEFAULT;
    out[shift] = { scheduled: counts[shift], required, met: counts[shift] >= required };
  }
  return out;
}

// ── Status presentation ───────────────────────────────────

export const statusLabels = {
  scheduled: 'Scheduled',
  in_progress: 'In Progress',
  completed: 'Completed',
  missed: 'Missed',
  cancelled: 'Cancelled',
};

export const statusColors = {
  scheduled: 'text-theme-secondary bg-surface-muted/40',
  in_progress: 'text-blue-400 bg-blue-500/10',
  completed: 'text-green-400 bg-green-500/10',
  missed: 'text-danger-400 bg-danger-500/10',
  cancelled: 'text-theme-muted bg-surface-muted/40',
};

// ── Workload, conflicts, auto-assign, export ──────────────

/**
 * Total scheduled minutes for a guard across the given entries.
 * Overnight-aware (uses entryInterval).
 */
export function computeHours(entries, guardId) {
  let total = 0;
  for (const e of entries) {
    if (e.guardId !== guardId) {continue;}
    const iv = entryInterval(e);
    if (Number.isFinite(iv.start) && Number.isFinite(iv.end)) {total += iv.end - iv.start;}
  }
  return total;
}

/**
 * Find overlapping and short-rest conflicts among entries (same guard).
 * Returns [{ type: 'overlap'|'rest', a, b, guardId, message }].
 */
export function findConflicts(entries, minRestHours = MIN_REST_HOURS) {
  const list = entries || [];
  const out = [];
  const minRest = minRestHours * 60;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    const ia = entryInterval(a);
    if (!Number.isFinite(ia.start) || !Number.isFinite(ia.end)) {continue;}
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (a.guardId !== b.guardId) {continue;}
      const ib = entryInterval(b);
      if (!Number.isFinite(ib.start) || !Number.isFinite(ib.end)) {continue;}
      if (ia.start < ib.end && ib.start < ia.end) {
        out.push({ type: 'overlap', a: a.id, b: b.id, guardId: a.guardId, message: `Overlap: ${a.date} ${a.startTime}–${a.endTime} vs ${b.date} ${b.startTime}–${b.endTime}` });
      } else if (ia.end <= ib.start) {
        const gap = ib.start - ia.end;
        if (gap < minRest) {out.push({ type: 'rest', a: a.id, b: b.id, guardId: a.guardId, message: `Rest ${(gap / 60).toFixed(1)}h < ${minRestHours}h between ${a.date} ${a.startTime}–${a.endTime} and ${b.date} ${b.startTime}–${b.endTime}` });}
      } else if (ib.end <= ia.start) {
        const gap = ia.start - ib.end;
        if (gap < minRest) {out.push({ type: 'rest', a: a.id, b: b.id, guardId: a.guardId, message: `Rest ${(gap / 60).toFixed(1)}h < ${minRestHours}h between ${b.date} ${b.startTime}–${b.endTime} and ${a.date} ${a.startTime}–${a.endTime}` });}
      }
    }
  }
  return out;
}

/**
 * Greedy fair auto-assign: fill open slots with the eligible guard having the
 * lowest current weekly hours. Respects leave (skipped), overlaps, and minimum
 * rest. Returns { assignments, unfilled }. Pure — writes nothing.
 */
export function autoAssign({ slots, guards, existingEntries, minRestHours = MIN_REST_HOURS }) {
  const assignments = [];
  const unfilled = [];
  const working = existingEntries ? [...existingEntries] : [];

  for (const slot of slots) {
    const eligible = [];
    for (const g of guards || []) {
      if (g.status === 'Leave') {continue;}
      const candidate = { guardId: g.id, date: slot.date, startTime: slot.startTime, endTime: slot.endTime, shift: slot.shift, siteId: slot.siteId };
      const issues = validateEntry(candidate, working, g, null, { minRestHours });
      if (!issues.some((i) => i.level === 'error')) {eligible.push(g);}
    }
    if (eligible.length === 0) { unfilled.push(slot); continue; }

    eligible.sort((a, b) => {
      const ha = computeHours(working, a.id);
      const hb = computeHours(working, b.id);
      if (ha !== hb) {return ha - hb;}
      return (a.name || '').localeCompare(b.name || '');
    });

    const chosen = eligible[0];
    assignments.push({ ...slot, guardId: chosen.id });
    working.push({ guardId: chosen.id, date: slot.date, startTime: slot.startTime, endTime: slot.endTime, shift: slot.shift, siteId: slot.siteId });
  }

  return { assignments, unfilled };
}

/**
 * Build target-week entries for a "copy last week" action. Preserves the
 * day-of-week offset, resets status to 'scheduled', and skips any position
 * already present in the target week (same guard + date + shift).
 * Returns { copied, skipped } — pure, writes nothing.
 */
export function copyWeekEntries(sourceEntries, sourceStart, targetStart, existingTargetEntries = []) {
  const copied = [];
  const skipped = [];
  for (const e of sourceEntries) {
    const offset = dayIndex(e.date) - dayIndex(sourceStart);
    if (offset < 0 || offset > 6) {continue;}
    const date = addDays(targetStart, offset);
    const clash = (existingTargetEntries || []).some((t) => t.date === date && t.guardId === e.guardId && t.shift === e.shift);
    if (clash) { skipped.push(e); continue; }
    copied.push({
      id: `copy_${e.id}__${date}`,
      date,
      guardId: e.guardId,
      siteId: e.siteId,
      startTime: e.startTime,
      endTime: e.endTime,
      shift: e.shift,
      templateId: e.templateId ?? null,
      status: 'scheduled',
    });
  }
  return { copied, skipped };
}

/**
 * Build a CSV string for roster entries. Columns: Date, Shift, Guard, Site,
 * Start, End, Status, Notes. Guard/site names resolve to 'Unknown' when missing.
 */
export function buildCsv(entries, guards = [], sites = []) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const name = (list, id) => (id ? list.find((x) => x.id === id)?.name || 'Unknown' : '');
  const header = ['Date', 'Shift', 'Guard', 'Site', 'Start', 'End', 'Status', 'Notes'];
  const rows = (entries || []).map((e) => [
    e.date,
    e.shift,
    name(guards, e.guardId),
    name(sites, e.siteId),
    e.startTime,
    e.endTime,
    statusLabels[e.status] || e.status || 'Scheduled',
    e.notes || '',
  ]);
  return [header, ...rows].map((r) => r.map(esc).join(',')).join('\n');
}
