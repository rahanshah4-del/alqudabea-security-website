/**
 * Pure attendance-domain logic (no React, Firebase, or I/O).
 *
 * All timestamps are epoch milliseconds (UTC). All shift times are 'HH:MM'.
 * Calendar boundaries ("today", shift start/end) are derived in Asia/Bahrain
 * (UTC+3, no DST). Directly unit-testable with Node.
 */
import { toMinutes, addDays } from '../utils/date.js';

const BAHRAIN_OFFSET_MIN = 180;
const MS_PER_MIN = 60000;

// ── Status presentation ───────────────────────────────────

export const ATT_STATUSES = ['present', 'late', 'absent', 'on_leave', 'half_day', 'early_leave'];

export const ATT_STATUS_LABELS = {
  present: 'Present',
  late: 'Late',
  absent: 'Absent',
  on_leave: 'On Leave',
  half_day: 'Half Day',
  early_leave: 'Early Leave',
};

export const ATT_STATUS_COLORS = {
  present: 'text-green-400 bg-green-500/10',
  late: 'text-amber-400 bg-amber-500/10',
  absent: 'text-danger-400 bg-danger-500/10',
  on_leave: 'text-blue-400 bg-blue-500/10',
  half_day: 'text-cyan-400 bg-cyan-500/10',
  early_leave: 'text-orange-400 bg-orange-500/10',
};

export const DEFAULT_SETTINGS = {
  graceMinutes: 15,
  autoCloseAfterShiftMinutes: 60,
  overtimeThresholdMinutes: 30,
  autoMarkAbsent: false,
  autoCloseForgotten: true,
  autoLookbackDays: 1,
  maxShiftHours: 16,
};

// ── Time helpers ──────────────────────────────────────────

function dateEpochMs(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Absolute epoch ms of a 'HH:MM' clock time on a 'YYYY-MM-DD' date in Bahrain. */
export function shiftTimeToEpochMs(date, time) {
  return dateEpochMs(date) + (toMinutes(time) - BAHRAIN_OFFSET_MIN) * MS_PER_MIN;
}

/** { start, end } epoch ms of a shift; overnight (end <= start) rolls end to next day. */
export function shiftStartEndEpochMs(date, startTime, endTime) {
  const start = shiftTimeToEpochMs(date, startTime);
  let end = shiftTimeToEpochMs(date, endTime);
  if (toMinutes(endTime) <= toMinutes(startTime)) { end += 24 * 60 * MS_PER_MIN; }
  return { start, end };
}

/** Bahrain { date, minutes } from an epoch ms timestamp. */
export function bahrainFromEpochMs(ms) {
  const shifted = ms + BAHRAIN_OFFSET_MIN * MS_PER_MIN;
  const d = new Date(shifted);
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

// ── Duration / status computation ─────────────────────────

export function computeWorkedMinutes(clockInMs, clockOutMs, breakMinutes = 0) {
  if (!clockInMs || !clockOutMs || clockOutMs < clockInMs) { return 0; }
  return Math.max(0, Math.floor((clockOutMs - clockInMs) / MS_PER_MIN) - (breakMinutes || 0));
}

export function computeLateMinutes(clockInMs, shiftStartMs) {
  if (!clockInMs || !shiftStartMs) { return 0; }
  return Math.max(0, Math.floor((clockInMs - shiftStartMs) / MS_PER_MIN));
}

/** On clock-in: derive lateMinutes and status (late only past the grace period). */
export function computeClockInStatus(clockInMs, shiftStartMs, graceMinutes) {
  const lateMinutes = computeLateMinutes(clockInMs, shiftStartMs);
  return { lateMinutes, status: lateMinutes > (graceMinutes ?? 0) ? 'late' : 'present' };
}

export function computeOvertimeMinutes(clockOutMs, shiftEndMs) {
  if (!clockOutMs || !shiftEndMs || clockOutMs <= shiftEndMs) { return 0; }
  return Math.floor((clockOutMs - shiftEndMs) / MS_PER_MIN);
}

/** Derived display status: persisted status, else late (incl. pending late), present, or 'expected'. */
export function deriveDisplayStatus(record, shiftStartMs, shiftEndMs, graceMinutes, nowMs) {
  if (record.status && record.status !== 'present' && record.status !== 'late') { return record.status; }
  const isLate = (record.lateMinutes || 0) > (graceMinutes ?? 0);
  if (record.clockIn || record.clockOut) { return isLate ? 'late' : 'present'; }
  if (nowMs > shiftStartMs + (graceMinutes ?? 0) * MS_PER_MIN) { return 'late'; }
  return 'expected';
}

// ── Validation ────────────────────────────────────────────

export function validateManualEntry(record, { nowMs, maxShiftHours = 16, toleranceMs = 5 * MS_PER_MIN } = {}) {
  const issues = [];
  const { clockIn, clockOut } = record;
  if (clockOut != null && clockIn != null && clockOut < clockIn) {
    issues.push({ code: 'clock_out_before_in', level: 'error', message: 'Clock-out must be after clock-in.' });
  }
  if (clockIn != null && nowMs && clockIn > nowMs + toleranceMs) {
    issues.push({ code: 'future_clock_in', level: 'error', message: 'Clock-in cannot be in the future.' });
  }
  if (clockOut != null && nowMs && clockOut > nowMs + toleranceMs) {
    issues.push({ code: 'future_clock_out', level: 'error', message: 'Clock-out cannot be in the future.' });
  }
  if (clockIn != null && clockOut != null && clockOut > clockIn && (clockOut - clockIn) / MS_PER_MIN > maxShiftHours * 60) {
    issues.push({ code: 'max_shift', level: 'warning', message: `Shift exceeds ${maxShiftHours}h — please confirm.` });
  }
  return issues;
}

export function validateSettings(s) {
  const issues = [];
  const num = (v, min, max, name) => { if (typeof v !== 'number' || v < min || v > max) { issues.push(`${name} must be between ${min} and ${max}.`); } };
  num(s.graceMinutes, 0, 240, 'Grace minutes');
  num(s.autoCloseAfterShiftMinutes, 0, 480, 'Auto-close after');
  num(s.overtimeThresholdMinutes, 0, 480, 'Overtime threshold');
  num(s.autoLookbackDays, 0, 7, 'Lookback days');
  num(s.maxShiftHours, 1, 24, 'Max shift hours');
  return issues;
}

// ── Expected rows ─────────────────────────────────────────

/** Roster entries that are expected to attend on the given date. */
export function generateExpectedRows(rosterEntries, date) {
  return (rosterEntries || []).filter((e) => e.date === date && e.status !== 'cancelled' && e.guardId && e.startTime && e.endTime);
}

/** Next unscheduled shift suffix for a guard+date: 'manual', 'manual2', … */
export function nextManualShift(existingRecords, guardId, date) {
  const prefix = `${guardId}__${date}__manual`;
  let max = 0;
  for (const r of existingRecords || []) {
    const id = r.id || '';
    if (!id.startsWith(prefix)) { continue; }
    const suffix = id.slice(prefix.length);
    if (suffix === '') { max = Math.max(max, 1); }
    else { const n = parseInt(suffix, 10); if (Number.isFinite(n)) { max = Math.max(max, n); } }
  }
  return max === 0 ? 'manual' : `manual${max + 1}`;
}

// ── Auto rules ────────────────────────────────────────────

/**
 * Compute what the auto engine should create/update for the lookback window.
 * Never touches a record whose source !== 'auto' or that has any history.
 * Returns { creates: [record], updates: [{ id, patch }] }.
 */
export function runAutoRules({ rosterEntries, attendanceRecords, settings, nowMs }) {
  const s = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const now = bahrainFromEpochMs(nowMs);
  const minDate = addDays(now.date, -s.autoLookbackDays);
  const creates = [];
  const updates = [];
  const byId = new Map((attendanceRecords || []).map((r) => [r.id, r]));

  for (const entry of rosterEntries || []) {
    if (entry.status === 'cancelled') { continue; }
    if (!entry.guardId || !entry.startTime || !entry.endTime) { continue; }
    if (entry.date < minDate || entry.date > now.date) { continue; }
    const shift = entry.shift || 'manual';
    const id = `${entry.guardId}__${entry.date}__${shift}`;
    const { end } = shiftStartEndEpochMs(entry.date, entry.startTime, entry.endTime);
    const existing = byId.get(id);

    if (!existing) {
      const rec = { id, date: entry.date, guardId: entry.guardId, siteId: entry.siteId || null, rosterEntryId: entry.id || null, shift, source: 'auto' };
      if (s.autoMarkAbsent && nowMs > end + s.graceMinutes * MS_PER_MIN) {
        rec.status = 'absent';
        rec.flags = { needsReview: true };
      }
      creates.push(rec);
      continue;
    }

    if (existing.source !== 'auto') { continue; }
    if (Array.isArray(existing.history) && existing.history.length > 0) { continue; }

    if (!existing.clockIn && !existing.status && s.autoMarkAbsent && nowMs > end + s.graceMinutes * MS_PER_MIN) {
      updates.push({ id, patch: { status: 'absent', flags: { needsReview: true } } });
    }

    if (!existing.clockOut && existing.clockIn && s.autoCloseForgotten && nowMs > end + s.autoCloseAfterShiftMinutes * MS_PER_MIN) {
      updates.push({ id, patch: { clockOut: end, flags: { autoClosed: true, needsReview: true } } });
    }

    if (existing.clockOut && typeof existing.clockOut === 'number' && existing.clockOut > end) {
      const overtime = Math.floor((existing.clockOut - end) / MS_PER_MIN);
      if (overtime > 0 && existing.overtimeMinutes !== overtime) {
        updates.push({ id, patch: { overtimeMinutes: overtime } });
      }
    }
  }

  return { creates, updates };
}

// ── Summary & export ──────────────────────────────────────

export function buildSummary(records, graceMinutes = 0) {
  const list = records || [];
  let present = 0;
  let late = 0;
  let absent = 0;
  let overtimeMin = 0;
  for (const r of list) {
    if (r.status === 'absent') { absent++; }
    else if (r.clockIn) {
      if ((r.lateMinutes || 0) > graceMinutes) { late++; } else { present++; }
    }
    overtimeMin += r.overtimeMinutes || 0;
  }
  return { present, late, absent, overtimeHours: Math.round((overtimeMin / 60) * 10) / 10, total: list.length };
}

export function buildAttendanceCsv(records, guards = [], sites = []) {
  const esc = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const name = (list, id) => (id ? list.find((x) => x.id === id)?.name || 'Unknown' : '');
  const fmtTs = (v) => (v == null ? '' : typeof v === 'number' ? new Date(v).toISOString() : String(v));
  const header = ['Date', 'Guard', 'Site', 'Shift', 'Clock In', 'Clock Out', 'Status', 'Worked (min)', 'Late (min)', 'Overtime (min)', 'Source'];
  const rows = (records || []).map((r) => [
    r.date,
    name(guards, r.guardId),
    name(sites, r.siteId),
    r.shift,
    fmtTs(r.clockIn),
    fmtTs(r.clockOut),
    ATT_STATUS_LABELS[r.status] || r.status || '',
    r.workedMinutes ?? '',
    r.lateMinutes ?? '',
    r.overtimeMinutes ?? '',
    r.source || '',
  ]);
  return [header, ...rows].map((r) => r.map(esc).join(',')).join('\n');
}
