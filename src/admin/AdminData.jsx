/**
 * Production Admin Data Service — ALQUDABEA Security Services W.L.L.
 *
 * All functions fetch from Firestore. Each returns a promise.
 * Callers should handle loading and empty states.
 */
import { db } from '@/firebase/config';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { RosterAPI } from '@/firebase/services';
import { AttendanceAPI } from '@/firebase/services';

function mapDocs(snap) {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function fetchAll(path, ...constraints) {
  if (!db) return [];
  try {
    const q = constraints.length > 0 ? query(collection(db, path), ...constraints) : collection(db, path);
    const snap = await getDocs(q);
    return mapDocs(snap);
  } catch (e) {
    console.error(`[AdminData] fetchAll(${path}) failed:`, e.message);
    return [];
  }
}

// ── Core Stats ────────────────────────────────────────────
export async function getDashboardStats() {
  const [guards, incidents, patrols, visitors] = await Promise.all([
    fetchAll('guards'),
    fetchAll('incidents'),
    fetchAll('patrols'),
    fetchAll('visitors'),
  ]);

  return {
    guardsOnDuty: guards.filter((g) => g.status === 'On Duty').length,
    guardsOffDuty: guards.filter((g) => g.status !== 'On Duty').length,
    totalGuards: guards.length,
    activeIncidents: incidents.filter((i) => i.status === 'Open').length,
    activePatrols: patrols.filter((p) => p.status === 'Active').length,
    visitorsToday: visitors.length,
    lastUpdated: new Date().toISOString(),
  };
}

// ── Activity Feed ─────────────────────────────────────────
export async function getActivityFeed() {
  const docs = await fetchAll('notifications', orderBy('createdAt', 'desc'), limit(10));
  return docs.map((a) => ({
    id: a.id,
    user: a.user || 'System',
    action: a.title || '',
    target: a.desc || '',
    time: a.createdAt?.toDate ? a.createdAt.toDate().toLocaleTimeString() : '—',
  }));
}

// ── Guards ────────────────────────────────────────────────
export async function getGuards() {
  return fetchAll('guards');
}

// ── Attendance ────────────────────────────────────────────
export async function getAttendance() {
  return fetchAll('attendance');
}

// ── Shifts ────────────────────────────────────────────────
export async function getShifts() {
  if (!db) { return { morning: [], evening: [], night: [] }; }
  const snap = await getDocs(collection(db, 'shifts'));
  const docs = mapDocs(snap);
  return {
    morning: docs.filter((s) => s.shift === 'morning'),
    evening: docs.filter((s) => s.shift === 'evening'),
    night: docs.filter((s) => s.shift === 'night'),
  };
}

// ── Clients ───────────────────────────────────────────────
export async function getClients() {
  return fetchAll('clients');
}

// ── Sites ─────────────────────────────────────────────────
export async function getSites() {
  return fetchAll('sites');
}

// ── Vehicles ──────────────────────────────────────────────
export async function getVehicles() {
  return fetchAll('vehicles');
}

// ── Finance ───────────────────────────────────────────────
export async function getFinance() {
  const invoices = await fetchAll('invoices');
  return { invoices };
}

// ── Notifications ─────────────────────────────────────────
export async function getNotifications() {
  return fetchAll('notifications', orderBy('createdAt', 'desc'), limit(20));
}

// ── Shifts by type ────────────────────────────────────────
export async function getShiftsByType(type) {
  const docs = await fetchAll('shifts');
  return docs.filter((s) => s.shift === type);
}

// ── Roster ────────────────────────────────────────────────

/**
 * Fetch roster entries for a date range (inclusive 'YYYY-MM-DD').
 * Non-swallowing — errors propagate to the caller.
 */
export async function getRosterForRange(start, end) {
  return RosterAPI.getForRange(start, end);
}

/**
 * Fetch all shift templates (the `shifts` collection) WITH their doc id,
 * unsorted. Non-swallowing — errors propagate to the caller.
 */
export async function getShiftTemplates() {
  if (!db) { throw new Error('Firebase not configured'); }
  const snap = await getDocs(collection(db, 'shifts'));
  return mapDocs(snap);
}

// ── Attendance ────────────────────────────────────────────

/**
 * Fetch attendance records for a date range (inclusive 'YYYY-MM-DD').
 * Non-swallowing — errors propagate to the caller.
 */
export async function getAttendanceForRange(start, end) {
  return AttendanceAPI.getForRange(start, end);
}

/**
 * Fetch the attendance settings doc (company/attendanceSettings).
 * Returns null when the doc is missing.
 */
export async function getAttendanceSettings() {
  return AttendanceAPI.getSettings();
}
