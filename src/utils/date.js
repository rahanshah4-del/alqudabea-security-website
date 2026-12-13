/**
 * Pure date/time helpers for the guard roster system.
 *
 * Calendar math is timezone-safe: "today" is derived in Asia/Bahrain
 * (UTC+3, no DST), and date arithmetic uses Date.UTC so it never shifts
 * across month/year boundaries due to the browser's local timezone.
 *
 * Dates are 'YYYY-MM-DD'. Times are 'HH:MM' (24h).
 * No React, Firebase, or I/O — safe to unit-test directly with Node.
 */

export const BAHRAIN_TIME_ZONE = 'Asia/Bahrain';
export const MINUTES_PER_DAY = 24 * 60;

/**
 * Today's date in Asia/Bahrain as 'YYYY-MM-DD'.
 */
export function bahrainToday() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: BAHRAIN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const value = (type) => parts.find((p) => p.type === type)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/**
 * Add n days to a 'YYYY-MM-DD' string (n may be negative).
 * Uses Date.UTC so browser-local DST never affects the result.
 */
export function addDays(dateStr, n) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * The Sunday (start) of the week containing dateStr.
 * Weekday convention: 0 = Sunday … 6 = Saturday.
 */
export function startOfWeek(dateStr) {
  return addDays(dateStr, -weekdayIndex(dateStr));
}

/**
 * Weekday index of dateStr: 0 = Sunday … 6 = Saturday.
 */
export function weekdayIndex(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Convert 'HH:MM' to minutes since midnight. Returns NaN for invalid input.
 */
export function toMinutes(time) {
  if (typeof time !== 'string') {return NaN;}
  const m = time.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) {return NaN;}
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) {return NaN;}
  return h * 60 + mm;
}

/**
 * Format minutes-since-midnight back to 'HH:MM' (24h, zero-padded).
 * Inverse of toMinutes(); values are wrapped into [0, 1440).
 */
export function formatTime(totalMinutes) {
  const m = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Duration of a shift in minutes, overnight-aware.
 *   endTime > startTime → normal (end - start)
 *   endTime < startTime → crosses midnight (1440 - start + end)
 *   endTime === startTime → 0 (invalid; callers validate first)
 */
export function shiftDuration(startTime, endTime) {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (Number.isNaN(start) || Number.isNaN(end)) {return NaN;}
  if (end > start) {return end - start;}
  if (end < start) {return MINUTES_PER_DAY - start + end;}
  return 0;
}

/**
 * List of 'YYYY-MM-DD' dates from start to end, inclusive.
 */
export function dateRange(start, end) {
  const dates = [];
  let cur = start;
  while (cur <= end) {
    dates.push(cur);
    cur = addDays(cur, 1);
  }
  return dates;
}

/**
 * Format a Firestore Timestamp (or Date / epoch ms) in Asia/Bahrain.
 * Defaults to 'HH:MM'. Pass extra Intl.DateTimeFormat options to change
 * the output (e.g. { month: 'short', day: 'numeric' }).
 */
export function formatTimestampInBahrain(ts, opts = {}) {
  if (!ts) { return '—'; }
  const d = ts && typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
  if (Number.isNaN(d.getTime())) { return '—'; }
  return new Intl.DateTimeFormat('en-US', { timeZone: BAHRAIN_TIME_ZONE, hour: '2-digit', minute: '2-digit', ...opts }).format(d);
}
