import { useState, useEffect, useCallback, useMemo } from 'react';
import { RosterAPI, addDocument, updateDocument, deleteDocument } from '@/firebase/services';
import { getShiftTemplates, getGuards, getSites, getRosterForRange } from '@/admin/AdminData';
import { bahrainToday, addDays, startOfWeek, dateRange } from '@/utils/date';
import {
  expandTemplateToDates,
  isCustomTemplate,
  siteCoverage,
  SHIFT_TYPES,
  entryInterval,
  findConflicts,
  buildCsv,
  copyWeekEntries,
} from '@/admin/rosterUtils';

const WEEK_DAYS = 7;

function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function useRoster() {
  const [guards, setGuards] = useState([]);
  const [sites, setSites] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Navigation
  const [view, setView] = useState('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(null);
  const [month, setMonth] = useState(() => bahrainToday().slice(0, 7));

  // Filters
  const [search, setSearch] = useState('');
  const [fGuard, setFGuard] = useState('');
  const [fSite, setFSite] = useState('');
  const [fShift, setFShift] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fConflictsOnly, setFConflictsOnly] = useState(false);

  // Modals & selection
  const [entryModal, setEntryModal] = useState(null);
  const [templateModal, setTemplateModal] = useState(null);
  const [autoAssignOpen, setAutoAssignOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

  const today = useMemo(() => bahrainToday(), []);
  const weekStart = useMemo(() => addDays(startOfWeek(today), weekOffset * 7), [today, weekOffset]);

  const range = useMemo(() => {
    if (view === 'week') {return { start: weekStart, end: addDays(weekStart, WEEK_DAYS - 1) };}
    if (view === 'day') {
      const d = selectedDate || today;
      return { start: d, end: d };
    }
    if (view === 'month') {
      const [y, m] = month.split('-').map(Number);
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, '0')}` };
    }
    return { start: addDays(today, -90), end: addDays(today, 14) };
  }, [view, weekStart, selectedDate, month, today]);

  // ── Load guards / sites / templates (once) ────────────────
  const loadRefData = useCallback(async () => {
    const [g, s] = await Promise.all([getGuards(), getSites()]);
    setGuards(g);
    setSites(s);
    try {
      setTemplates(await getShiftTemplates());
    } catch (e) {
      setError(`Failed to load shift templates: ${e?.message || e}`);
    }
  }, []);

  useEffect(() => { loadRefData(); }, [loadRefData]);

  const refreshTemplates = useCallback(async () => {
    try { setTemplates(await getShiftTemplates()); } catch (e) { console.error(e); }
  }, []);

  // ── Real-time roster entries for the visible range ────────
  useEffect(() => {
    let unsub;
    try {
      unsub = RosterAPI.listenForRange(
        range.start,
        range.end,
        (data) => { setEntries(data); setLoading(false); },
        (err) => { setError(`Failed to load roster entries: ${err?.message || err}`); setLoading(false); },
      );
    } catch (e) {
      setError(e?.message || String(e));
      setLoading(false);
    }
    return () => { if (unsub) {unsub();} };
  }, [range.start, range.end]);

  // ── Derived templates ──────────────────────────────────────
  const customTemplates = useMemo(() => templates.filter(isCustomTemplate), [templates]);

  const generatableTemplates = useMemo(
    () => templates.filter((t) => t.active !== false && !isCustomTemplate(t) && !!t.guardId && !!t.startTime && !!t.endTime),
    [templates],
  );

  // ── Materialize future dates when a week is opened ─────────
  useEffect(() => {
    if (view !== 'week') {return;}
    const upserts = [];
    for (const t of generatableTemplates) {
      for (const date of expandTemplateToDates(t, range.start, range.end)) {
        if (date < today) {continue;}
        upserts.push({
          id: `${t.id}__${date}`,
          date,
          templateId: t.id,
          guardId: t.guardId,
          siteId: t.siteId,
          startTime: t.startTime,
          endTime: t.endTime,
          shift: t.shift,
        });
      }
    }
    if (upserts.length) {
      RosterAPI.bulkSet(upserts).catch((e) => console.error('Materialize failed:', e));
    }
  }, [generatableTemplates, range.start, range.end, view, today]);

  // ── Conflicts ──────────────────────────────────────────────
  const conflicts = useMemo(() => findConflicts(entries), [entries]);
  const conflictIds = useMemo(() => {
    const s = new Set();
    conflicts.forEach((c) => { s.add(c.a); s.add(c.b); });
    return s;
  }, [conflicts]);

  // ── Lookup helpers ─────────────────────────────────────────
  const guardName = useCallback((id) => (id ? guards.find((g) => g.id === id)?.name || 'Unknown' : '—'), [guards]);
  const siteName = useCallback((id) => (id ? sites.find((s) => s.id === id)?.name || 'Unknown' : '—'), [sites]);
  const entryStatus = useCallback((e) => e.status || 'scheduled', []);

  // ── Filters ────────────────────────────────────────────────
  const filterEntry = useCallback((e) => {
    if (fShift && e.shift !== fShift) {return false;}
    if (fStatus && entryStatus(e) !== fStatus) {return false;}
    if (fGuard && e.guardId !== fGuard) {return false;}
    if (fSite && e.siteId !== fSite) {return false;}
    if (fConflictsOnly && !conflictIds.has(e.id)) {return false;}
    if (search) {
      const q = search.toLowerCase();
      const g = guardName(e.guardId).toLowerCase();
      const s = siteName(e.siteId).toLowerCase();
      if (!g.includes(q) && !s.includes(q) && !String(e.date).includes(q)) {return false;}
    }
    return true;
  }, [fShift, fStatus, fGuard, fSite, fConflictsOnly, conflictIds, search, guardName, siteName, entryStatus]);

  const filteredEntries = useMemo(() => entries.filter(filterEntry), [entries, filterEntry]);

  // ── Cell contents: saved entries + template projections ────
  const getCellEntries = useCallback((date, shift) => {
    const saved = entries.filter((e) => e.date === date && e.shift === shift && filterEntry(e));
    const projected = [];
    for (const t of generatableTemplates) {
      if (t.shift !== shift) {continue;}
      if (expandTemplateToDates(t, date, date).length === 0) {continue;}
      if (entries.some((e) => e.templateId === t.id && e.date === date)) {continue;}
      const p = { date, templateId: t.id, guardId: t.guardId, siteId: t.siteId, startTime: t.startTime, endTime: t.endTime, shift: t.shift, isProjection: true };
      if (filterEntry(p)) {projected.push(p);}
    }
    return { saved, projected };
  }, [entries, generatableTemplates, filterEntry]);

  // ── Summary ────────────────────────────────────────────────
  const summary = useMemo(() => {
    const dates = dateRange(range.start, range.end);
    let required = 0;
    let met = 0;
    let unfilled = 0;
    for (const site of sites) {
      for (const date of dates) {
        const cov = siteCoverage(entries, site, date);
        for (const shift of SHIFT_TYPES) {
          const c = cov[shift];
          required += c.required;
          met += Math.min(c.scheduled, c.required);
          if (!c.met) {unfilled += (c.required - c.scheduled);}
        }
      }
    }
    const pct = required ? Math.round((met / required) * 100) : 100;
    let mins = 0;
    for (const e of entries) {
      if (e.date < range.start || e.date > range.end) {continue;}
      const iv = entryInterval(e);
      if (Number.isFinite(iv.start) && Number.isFinite(iv.end)) {mins += iv.end - iv.start;}
    }
    return { pct, unfilled, conflicts: conflicts.length, hours: Math.round((mins / 60) * 10) / 10 };
  }, [entries, sites, range, conflicts]);

  // ── Open slots for auto-assign ─────────────────────────────
  const openSlots = useMemo(() => {
    if (view !== 'week') {return [];}
    const slots = [];
    for (const t of generatableTemplates) {
      for (const date of expandTemplateToDates(t, weekStart, addDays(weekStart, WEEK_DAYS - 1))) {
        if (entries.some((e) => e.templateId === t.id && e.date === date)) {continue;}
        slots.push({ date, templateId: t.id, siteId: t.siteId, shift: t.shift, startTime: t.startTime, endTime: t.endTime });
      }
    }
    return slots;
  }, [generatableTemplates, entries, weekStart, view]);

  // ── Navigation helpers ─────────────────────────────────────
  const goToday = useCallback(() => { setWeekOffset(0); setSelectedDate(null); setMonth(today.slice(0, 7)); setView('week'); }, [today]);
  const prevWeek = useCallback(() => setWeekOffset((w) => w - 1), []);
  const nextWeek = useCallback(() => setWeekOffset((w) => w + 1), []);
  const prevMonth = useCallback(() => setMonth((m) => shiftMonth(m, -1)), []);
  const nextMonth = useCallback(() => setMonth((m) => shiftMonth(m, 1)), []);

  // ── Modal open/close ───────────────────────────────────────
  const openEntryModal = useCallback((initial) => {
    setEntryModal({ mode: initial?.id ? 'edit' : 'add', initial: initial || null });
  }, []);
  const closeEntryModal = useCallback(() => setEntryModal(null), []);
  const openTemplateModal = useCallback((template) => setTemplateModal({ mode: template?.id ? 'edit' : 'add', template: template || null }), []);
  const closeTemplateModal = useCallback(() => setTemplateModal(null), []);
  const openAutoAssign = useCallback(() => setAutoAssignOpen(true), []);
  const closeAutoAssign = useCallback(() => setAutoAssignOpen(false), []);

  // ── Entry actions ──────────────────────────────────────────
  const saveEntry = useCallback(async (entry, mode, id) => {
    const payload = { ...entry, status: entry.status || 'scheduled', statusSource: 'manual' };
    if (mode === 'edit' && id) {await RosterAPI.update(id, payload);}
    else {await RosterAPI.add(payload);}
  }, []);

  const deleteEntry = useCallback(async (id) => { await RosterAPI.delete(id); }, []);

  const markStatus = useCallback(async (id, status) => { await RosterAPI.update(id, { status, statusSource: 'manual' }); }, []);

  const duplicateEntry = useCallback((entry) => {
    openEntryModal({
      mode: 'add',
      initial: { date: entry.date, guardId: entry.guardId, siteId: entry.siteId, shift: entry.shift, startTime: entry.startTime, endTime: entry.endTime, status: 'scheduled' },
    });
  }, [openEntryModal]);

  const swapGuards = useCallback(async (idA, idB) => {
    const a = entries.find((e) => e.id === idA);
    const b = entries.find((e) => e.id === idB);
    if (!a || !b) {return;}
    await Promise.all([RosterAPI.update(idA, { guardId: b.guardId }), RosterAPI.update(idB, { guardId: a.guardId })]);
    setSelectedIds([]);
    setNotice('Guards swapped.');
  }, [entries]);

  const bulkStatus = useCallback(async (ids, status) => {
    await Promise.all(ids.map((id) => RosterAPI.update(id, { status, statusSource: 'manual' })));
    setSelectedIds([]);
    setNotice(`Updated ${ids.length} entries.`);
  }, []);

  const bulkDelete = useCallback(async (ids) => {
    await Promise.all(ids.map((id) => RosterAPI.delete(id)));
    setSelectedIds([]);
    setNotice(`Deleted ${ids.length} entries.`);
  }, []);

  const toggleSelect = useCallback((id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  // ── Template actions ───────────────────────────────────────
  const addTemplate = useCallback(async (data) => {
    await addDocument('shifts', { ...data, active: data.active ?? true });
    await refreshTemplates();
    setNotice('Template added.');
  }, [refreshTemplates]);

  const updateTemplate = useCallback(async (id, data) => {
    await updateDocument('shifts', id, data);
    await refreshTemplates();
    setNotice('Template updated.');
  }, [refreshTemplates]);

  const deleteTemplate = useCallback(async (id) => {
    await deleteDocument('shifts', id);
    await refreshTemplates();
    setNotice('Template deleted.');
  }, [refreshTemplates]);

  // ── Copy last week ─────────────────────────────────────────
  const copyLastWeek = useCallback(async () => {
    const sourceStart = addDays(weekStart, -7);
    const sourceEnd = addDays(weekStart, -1);
    const [sourceEntries, targetEntries] = await Promise.all([
      getRosterForRange(sourceStart, sourceEnd),
      getRosterForRange(weekStart, addDays(weekStart, WEEK_DAYS - 1)),
    ]);
    const { copied, skipped } = copyWeekEntries(sourceEntries, sourceStart, weekStart, targetEntries);
    if (copied.length) {await RosterAPI.bulkSet(copied);}
    setNotice(`Copied ${copied.length} entries to this week (${skipped.length} skipped).`);
    return { copied: copied.length, skipped: skipped.length };
  }, [weekStart]);

  // ── Auto assign apply ──────────────────────────────────────
  const applyAutoAssign = useCallback(async (assignments) => {
    const writes = assignments.map((a) => ({
      id: `${a.templateId}__${a.date}`,
      date: a.date,
      templateId: a.templateId,
      guardId: a.guardId,
      siteId: a.siteId,
      startTime: a.startTime,
      endTime: a.endTime,
      shift: a.shift,
    }));
    if (writes.length) {await RosterAPI.bulkSet(writes);}
    setNotice(`Assigned ${writes.length} slot(s).`);
  }, []);

  // ── Export / print ─────────────────────────────────────────
  const exportCsv = useCallback(() => {
    const csv = buildCsv(filteredEntries, guards, sites);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roster-${range.start}_${range.end}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [filteredEntries, guards, sites, range]);

  const printView = useCallback(() => { window.print(); }, []);

  return {
    guards, sites, templates, entries, loading, error, notice, setNotice,
    view, setView, weekOffset, setWeekOffset, selectedDate, setSelectedDate, month, setMonth,
    today, weekStart, range,
    goToday, prevWeek, nextWeek, prevMonth, nextMonth,
    generatableTemplates, customTemplates, conflicts, conflictIds, summary,
    search, setSearch, fGuard, setFGuard, fSite, setFSite, fShift, setFShift, fStatus, setFStatus, fConflictsOnly, setFConflictsOnly,
    filteredEntries, guardName, siteName, entryStatus, getCellEntries,
    entryModal, openEntryModal, closeEntryModal,
    templateModal, openTemplateModal, closeTemplateModal,
    autoAssignOpen, openAutoAssign, closeAutoAssign,
    openSlots,
    saveEntry, deleteEntry, markStatus, duplicateEntry, swapGuards, bulkStatus, bulkDelete, toggleSelect, selectedIds, setSelectedIds,
    addTemplate, updateTemplate, deleteTemplate, copyLastWeek, applyAutoAssign,
    exportCsv, printView,
  };
}
