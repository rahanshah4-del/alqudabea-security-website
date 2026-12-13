import { useState, useEffect, useCallback, useMemo } from 'react';
import { AttendanceAPI, RosterAPI, getDocument } from '@/firebase/services';
import { getGuards, getSites, getAttendanceSettings } from '@/admin/AdminData';
import { bahrainToday, addDays, formatTimestampInBahrain } from '@/utils/date';
import { serverTimestamp, Timestamp } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import {
  DEFAULT_SETTINGS,
  runAutoRules,
  computeClockInStatus,
  computeWorkedMinutes,
  computeOvertimeMinutes,
  shiftStartEndEpochMs,
  shiftTimeToEpochMs,
  validateManualEntry,
  validateSettings,
  buildSummary,
  buildAttendanceCsv,
  nextManualShift,
  generateExpectedRows,
  deriveDisplayStatus,
  bahrainFromEpochMs,
} from '@/admin/attendanceUtils';

function earlier(a, b) { return a < b ? a : b; }
function later(a, b) { return a > b ? a : b; }

export function useAttendance() {
  const { user } = useAuth();

  const [guards, setGuards] = useState([]);
  const [sites, setSites] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [attendance, setAttendance] = useState([]);
  const [legacy, setLegacy] = useState([]);
  const [rosterEntries, setRosterEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [autoResult, setAutoResult] = useState(null);

  const [view, setView] = useState('today');
  const [selectedDate, setSelectedDate] = useState(null);
  const [month, setMonth] = useState(() => bahrainToday().slice(0, 7));

  const [search, setSearch] = useState('');
  const [fGuard, setFGuard] = useState('');
  const [fSite, setFSite] = useState('');
  const [fStatus, setFStatus] = useState('');

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [entryModal, setEntryModal] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const today = useMemo(() => bahrainToday(), []);

  // ── Load static refs + settings ───────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [g, s] = await Promise.all([getGuards(), getSites()]);
        setGuards(g);
        setSites(s);
        const cfg = await getAttendanceSettings();
        if (cfg) { setSettings({ ...DEFAULT_SETTINGS, ...cfg }); }
      } catch (e) {
        setError(`Failed to load attendance data: ${e?.message || e}`);
      }
    })();
  }, []);

  // legacy records (no date) — one-time read
  useEffect(() => {
    AttendanceAPI.getAll().then((all) => setLegacy(all.filter((r) => !r.date))).catch(() => {});
  }, []);

  // visible range
  const visibleRange = useMemo(() => {
    if (view === 'today') { const d = today; return { start: d, end: d }; }
    if (view === 'daily') { const d = selectedDate || today; return { start: d, end: d }; }
    if (view === 'monthly') {
      const [y, m] = month.split('-').map(Number);
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, '0')}` };
    }
    return { start: addDays(today, -90), end: today }; // history
  }, [view, today, selectedDate, month]);

  const lookbackStart = useMemo(() => addDays(today, -(settings.autoLookbackDays ?? 1)), [today, settings]);

  // ── Real-time attendance + roster for lookback window ─────
  useEffect(() => {
    const attStart = earlier(visibleRange.start, lookbackStart);
    const attEnd = later(visibleRange.end, today);
    let unsubAtt;
    let unsubRos;
    try {
      unsubAtt = AttendanceAPI.listenForRange(attStart, attEnd, (data) => { setAttendance(data); setLoading(false); }, (err) => { setError(`Failed to load attendance: ${err?.message || err}`); setLoading(false); });
      unsubRos = RosterAPI.listenForRange(lookbackStart, today, (data) => setRosterEntries(data), (err) => console.error('[attendance] roster listen failed', err));
    } catch (e) {
      setError(e?.message || String(e));
      setLoading(false);
    }
    return () => { if (unsubAtt) { unsubAtt(); } if (unsubRos) { unsubRos(); } };
  }, [visibleRange.start, visibleRange.end, lookbackStart, today]);

  // tick for pending-late derivation
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // ── Auto engine ───────────────────────────────────────────
  const runAuto = useCallback(async () => {
    const normalized = attendance.map((r) => ({ ...r, clockIn: r.clockIn?.toMillis?.() ?? null, clockOut: r.clockOut?.toMillis?.() ?? null }));
    const { creates, updates } = runAutoRules({ rosterEntries, attendanceRecords: normalized, settings, nowMs: Date.now() });
    let created = 0;
    let marked = 0;
    if (creates.length) { created = (await AttendanceAPI.bulkCreateIfMissing(creates)).created; }
    for (const u of updates) { if (await AttendanceAPI.applyAutoPatchTx(u.id, u.patch)) { marked += 1; } }
    if (created || marked) { setAutoResult({ created, marked, at: Date.now() }); }
  }, [attendance, rosterEntries, settings]);

  useEffect(() => {
    if (loading) { return; }
    runAuto();
    const id = setInterval(runAuto, 180000);
    return () => clearInterval(id);
  }, [runAuto, loading]);

  // ── Lookups ───────────────────────────────────────────────
  const guardName = useCallback((id) => (id ? guards.find((g) => g.id === id)?.name || 'Unknown' : '—'), [guards]);
  const siteName = useCallback((id) => (id ? sites.find((s) => s.id === id)?.name || 'Unknown' : '—'), [sites]);
  const rosterById = useMemo(() => new Map(rosterEntries.map((e) => [e.id, e])), [rosterEntries]);

  // ── Actions ───────────────────────────────────────────────
  const syncRoster = useCallback(async (rosterEntryId, status) => {
    try {
      const e = await getDocument('rosterEntries', rosterEntryId);
      if (!e || e.status === 'cancelled') { return 'skipped'; }
      if (e.statusSource === 'manual') { return 'manual'; }
      await RosterAPI.update(rosterEntryId, { status, statusSource: 'attendance' });
      return 'updated';
    } catch (err) { console.error('roster sync failed', err); return 'error'; }
  }, []);

  const clockIn = useCallback(async (guardId, date, shift, rosterEntryId, siteId, startTime, endTime) => {
    const id = `${guardId}__${date}__${shift}`;
    let patch;
    if (startTime && endTime) {
      const { start } = shiftStartEndEpochMs(date, startTime, endTime);
      const { lateMinutes, status } = computeClockInStatus(Date.now(), start, settings.graceMinutes);
      patch = { clockIn: serverTimestamp(), lateMinutes, status, source: 'manual' };
    } else {
      patch = { clockIn: serverTimestamp(), lateMinutes: 0, status: 'present', source: 'manual' };
    }
    await AttendanceAPI.clockInTx(id, { ...patch, guardId, siteId: siteId || null, rosterEntryId: rosterEntryId || null, date, shift }, { at: Timestamp.now(), by: user?.uid || 'admin', field: 'clockIn', reason: 'Manual clock-in' });
    let note = `${guardName(guardId)} clocked in.`;
    if (rosterEntryId) { if (await syncRoster(rosterEntryId, 'in_progress') === 'manual') { note += ' Roster status kept (set manually).'; } }
    setNotice(note);
  }, [settings.graceMinutes, user, guardName, syncRoster]);

  const clockOut = useCallback(async (rec) => {
    const clockInMs = rec.clockIn?.toMillis?.() ?? null;
    const entry = rec.rosterEntryId ? rosterById.get(rec.rosterEntryId) : null;
    const shiftEndMs = entry ? shiftStartEndEpochMs(entry.date, entry.startTime, entry.endTime).end : null;
    const workedMinutes = clockInMs ? computeWorkedMinutes(clockInMs, Date.now(), 0) : null;
    const overtimeMinutes = clockInMs && shiftEndMs ? computeOvertimeMinutes(Date.now(), shiftEndMs) : 0;
    const patch = { clockOut: serverTimestamp(), workedMinutes, overtimeMinutes };
    await AttendanceAPI.clockOutTx(rec.id, patch, { at: Timestamp.now(), by: user?.uid || 'admin', field: 'clockOut', reason: 'Manual clock-out' });
    let note = `${guardName(rec.guardId)} clocked out.`;
    if (rec.rosterEntryId) { if (await syncRoster(rec.rosterEntryId, 'completed') === 'manual') { note += ' Roster status kept (set manually).'; } }
    setNotice(note);
  }, [rosterById, user, guardName, syncRoster]);

  const saveManual = useCallback(async (form, mode, id) => {
    const clockInMs = form.clockIn ? shiftTimeToEpochMs(form.date, form.clockIn) : null;
    let clockOutMs = form.clockOut ? shiftTimeToEpochMs(form.date, form.clockOut) : null;
    if (clockOutMs && clockInMs && clockOutMs < clockInMs) { clockOutMs = clockOutMs + 24 * 60 * 60000; }
    const issues = validateManualEntry({ clockIn: clockInMs, clockOut: clockOutMs }, { nowMs: Date.now(), maxShiftHours: settings.maxShiftHours });
    const errors = issues.filter((i) => i.level === 'error');
    if (errors.length) { return { ok: false, issues }; }

    const patch = {
      date: form.date,
      guardId: form.guardId || null,
      siteId: form.siteId || null,
      rosterEntryId: form.rosterEntryId || null,
      shift: form.shift || 'manual',
      source: 'manual',
      status: form.status || 'present',
      notes: form.notes || '',
      workedMinutes: clockInMs && clockOutMs ? computeWorkedMinutes(clockInMs, clockOutMs, 0) : null,
      overtimeMinutes: 0,
    };
    if (clockInMs) { patch.clockIn = Timestamp.fromMillis(clockInMs); patch.lateMinutes = 0; }
    if (clockOutMs) { patch.clockOut = Timestamp.fromMillis(clockOutMs); }

    const h = { at: Timestamp.now(), by: user?.uid || 'admin', field: mode, from: null, to: form, reason: form.reason || 'Manual entry' };
    if (mode === 'edit' && id) { await AttendanceAPI.updateWithHistoryTx(id, patch, h); }
    else {
      let shift = form.shift || 'manual';
      if (shift === 'manual') { shift = nextManualShift(attendance, form.guardId, form.date); }
      const newId = `${form.guardId}__${form.date}__${shift}`;
      await AttendanceAPI.clockInTx(newId, { ...patch, shift }, h);
    }
    if (form.rosterEntryId && form.status === 'absent') { syncRoster(form.rosterEntryId, 'missed'); }
    setNotice('Attendance saved.');
    return { ok: true, issues };
  }, [settings.maxShiftHours, user, attendance, syncRoster]);

  const markLeave = useCallback(async (guardId, date) => {
    const shift = nextManualShift(attendance, guardId, date);
    const id = `${guardId}__${date}__${shift}`;
    const patch = { date, guardId, siteId: guards.find((g) => g.id === guardId)?.assignedSite || null, shift, source: 'manual', status: 'on_leave' };
    await AttendanceAPI.createIfMissing(id, patch);
    setNotice(`${guardName(guardId)} marked on leave.`);
  }, [attendance, guards, guardName]);

  const bulkMark = useCallback(async (rows, status, reason) => {
    const h = { at: Timestamp.now(), by: user?.uid || 'admin', field: 'created', from: null, to: status, reason };
    const out = [];
    for (const r of rows) {
      const id = `${r.guardId}__${r.date}__${r.shift}`;
      out.push({ id, date: r.date, guardId: r.guardId, siteId: r.siteId, rosterEntryId: r.rosterEntryId || null, shift: r.shift, source: 'manual', status, history: [h] });
    }
    const res = await AttendanceAPI.bulkCreateIfMissing(out);
    setNotice(`Bulk mark complete: ${res.created} created, ${res.skipped} already existed.`);
    return res;
  }, [user]);

  const approve = useCallback(async (rec) => {
    await AttendanceAPI.updateWithHistoryTx(rec.id, { 'flags.needsReview': false }, { at: Timestamp.now(), by: user?.uid || 'admin', field: 'review', reason: 'Approved' });
    setNotice('Correction approved.');
  }, [user]);

  const reject = useCallback(async (rec) => {
    const patch = rec.status === 'absent' ? { status: 'present', source: 'manual', 'flags.needsReview': false } : { 'flags.needsReview': false };
    await AttendanceAPI.updateWithHistoryTx(rec.id, patch, { at: Timestamp.now(), by: user?.uid || 'admin', field: 'review', reason: 'Rejected' });
    setNotice('Correction rejected.');
  }, [user]);

  const saveSettings = useCallback(async (cfg) => {
    const issues = validateSettings(cfg);
    if (issues.length) { return { ok: false, issues }; }
    await AttendanceAPI.saveSettings(cfg);
    setSettings({ ...DEFAULT_SETTINGS, ...cfg });
    setNotice('Settings saved.');
    return { ok: true, issues: [] };
  }, []);

  // ── Filters ───────────────────────────────────────────────
  const filterRecord = useCallback((r) => {
    if (fGuard && r.guardId !== fGuard) { return false; }
    if (fSite && r.siteId !== fSite) { return false; }
    if (fStatus && (r.status || '') !== fStatus) { return false; }
    if (search) {
      const q = search.toLowerCase();
      const g = guardName(r.guardId).toLowerCase();
      const s = siteName(r.siteId).toLowerCase();
      if (!g.includes(q) && !s.includes(q) && !String(r.date || '').includes(q)) { return false; }
    }
    return true;
  }, [fGuard, fSite, fStatus, search, guardName, siteName]);

  const rangeRecords = useMemo(() => attendance.filter((r) => r.date >= visibleRange.start && r.date <= visibleRange.end), [attendance, visibleRange]);
  const filteredRecords = useMemo(() => rangeRecords.filter(filterRecord), [rangeRecords, filterRecord]);
  const summary = useMemo(() => buildSummary(filteredRecords, settings.graceMinutes), [filteredRecords, settings.graceMinutes]);

  const exportCsv = useCallback(() => {
    const csv = buildAttendanceCsv(filteredRecords, guards, sites);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${visibleRange.start}_${visibleRange.end}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [filteredRecords, guards, sites, visibleRange]);

  const printView = useCallback(() => { window.print(); }, []);

  return {
    guards, sites, settings, attendance, legacy, rosterEntries, loading, error, notice, setNotice, autoResult,
    view, setView, selectedDate, setSelectedDate, month, setMonth, today, visibleRange, nowMs,
    search, setSearch, fGuard, setFGuard, fSite, setFSite, fStatus, setFStatus,
    filteredRecords, summary, rosterById,
    guardName, siteName,
    clockIn, clockOut, saveManual, markLeave, bulkMark, approve, reject, saveSettings, runAuto,
    exportCsv, printView,
    entryModal, setEntryModal, bulkOpen, setBulkOpen, settingsOpen, setSettingsOpen,
    fmtTs: formatTimestampInBahrain,
    genExpected: generateExpectedRows,
    derive: deriveDisplayStatus,
    bahrainNow: () => bahrainFromEpochMs(Date.now()),
  };
}
