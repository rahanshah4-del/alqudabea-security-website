/**
 * Firestore & Storage CRUD Services — production-ready.
 * Modular, tree-shakeable, with error handling on every operation.
 */
import { db, storage } from '@/firebase/config';
import { collection, doc, addDoc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, query, orderBy, limit, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { where, writeBatch } from 'firebase/firestore';
import { runTransaction, Timestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

function handleError(op, err) {
  if (err.message === 'Firebase not configured') { console.warn(`[Firebase] ${op} skipped — not configured`); return null; }
  console.error(`[Firebase] ${op} failed:`, err.message);
  throw err;
}

function checkDb() { if (!db) { throw new Error('Firebase not configured'); } }
function checkStorage() { if (!storage) { throw new Error('Firebase Storage not configured'); } }

// ── Generic CRUD ─────────────────────────────────────────
export async function getCollection(path, ...constraints) {
  try { checkDb(); const q = constraints.length > 0 ? query(collection(db, path), ...constraints) : collection(db, path); const snap = await getDocs(q); return snap.docs.map((d) => ({ id: d.id, ...d.data() })); }
  catch (e) { return handleError(`getCollection(${path})`, e) || []; }
}
export async function getDocument(path, id) {
  try { checkDb(); const snap = await getDoc(doc(db, path, id)); return snap.exists() ? { id: snap.id, ...snap.data() } : null; }
  catch (e) { return handleError(`getDocument(${path}/${id})`, e) || null; }
}
export async function addDocument(path, data) {
  try { checkDb(); const r = await addDoc(collection(db, path), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }); return r.id; }
  catch (e) { return handleError(`addDocument(${path})`, e) || null; }
}
export async function setDocument(path, id, data) {
  try { checkDb(); await setDoc(doc(db, path, id), { ...data, updatedAt: serverTimestamp() }, { merge: true }); }
  catch (e) { handleError(`setDocument(${path}/${id})`, e); }
}
export async function updateDocument(path, id, data) {
  try { checkDb(); await updateDoc(doc(db, path, id), { ...data, updatedAt: serverTimestamp() }); }
  catch (e) { handleError(`updateDocument(${path}/${id})`, e); }
}
export async function deleteDocument(path, id) {
  try { checkDb(); await deleteDoc(doc(db, path, id)); }
  catch (e) { handleError(`deleteDocument(${path}/${id})`, e); }
}
export function listenCollection(path, callback, ...constraints) {
  if (!db) { console.warn('[Firebase] listenCollection skipped — not configured'); return () => {}; }
  const q = constraints.length > 0 ? query(collection(db, path), ...constraints) : collection(db, path);
  return onSnapshot(q, (snap) => { callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); }, (e) => { handleError(`listenCollection(${path})`, e); });
}

// ── Storage ──────────────────────────────────────────────
export async function uploadFile(path, file) {
  try { checkStorage(); const storageRef = ref(storage, path); const snap = await uploadBytes(storageRef, file); return getDownloadURL(snap.ref); }
  catch (e) { return handleError(`uploadFile(${path})`, e) || null; }
}
export async function deleteFile(path) {
  try { checkStorage(); await deleteObject(ref(storage, path)); }
  catch (e) { handleError(`deleteFile(${path})`, e); }
}

// ── Named Collection APIs ────────────────────────────────
export const GuardsAPI = {
  getAll: () => getCollection('guards'),
  getById: (id) => getDocument('guards', id),
  add: (data) => addDocument('guards', data),
  update: (id, data) => updateDocument('guards', id, data),
  delete: (id) => deleteDocument('guards', id),
  listen: (cb) => listenCollection('guards', cb),
  uploadPhoto: (id, file) => uploadFile(`guards/${id}/photo`, file),
};

export const ClientsAPI = {
  getAll: () => getCollection('clients'),
  add: (data) => addDocument('clients', data),
  update: (id, data) => updateDocument('clients', id, data),
  delete: (id) => deleteDocument('clients', id),
  listen: (cb) => listenCollection('clients', cb),
};

export const SitesAPI = {
  getAll: () => getCollection('sites'),
  add: (data) => addDocument('sites', data),
  update: (id, data) => updateDocument('sites', id, data),
  delete: (id) => deleteDocument('sites', id),
  listen: (cb) => listenCollection('sites', cb),
};

async function attendanceCreateIfMissing(id, data) {
  checkDb();
  return runTransaction(db, async (tx) => {
    const ref = doc(db, 'attendance', id);
    const snap = await tx.get(ref);
    if (snap.exists()) { return false; }
    tx.set(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    return true;
  });
}

function attendanceHistoryPatch(existing, patch, historyEntry) {
  const history = Array.isArray(existing.history) ? existing.history : [];
  const update = { ...patch, updatedAt: serverTimestamp() };
  if (historyEntry) { update.history = [...history, historyEntry]; }
  return update;
}

export const AttendanceAPI = {
  getAll: () => getCollection('attendance'),
  clockIn: (guardId, data) => addDocument('attendance', { guardId, type: 'in', timestamp: serverTimestamp(), ...data }),
  clockOut: (guardId, data) => addDocument('attendance', { guardId, type: 'out', timestamp: serverTimestamp(), ...data }),
  listen: (cb) => listenCollection('attendance', cb),

  // ── Range reads (non-swallowing) ────────────────────────
  getForRange: async (start, end) => {
    checkDb();
    const q = query(collection(db, 'attendance'), where('date', '>=', start), where('date', '<=', end));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  listenForRange: (start, end, callback, onError) => {
    checkDb();
    const q = query(collection(db, 'attendance'), where('date', '>=', start), where('date', '<=', end));
    return onSnapshot(
      q,
      (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => { if (onError) { onError(err); } else { console.error('[Attendance] listenForRange failed:', err.message); } },
    );
  },

  // ── Settings ────────────────────────────────────────────
  getSettings: async () => {
    checkDb();
    const snap = await getDoc(doc(db, 'company', 'attendanceSettings'));
    return snap.exists() ? snap.data() : null;
  },

  saveSettings: async (settings) => {
    checkDb();
    await setDoc(doc(db, 'company', 'attendanceSettings'), { ...settings, updatedAt: serverTimestamp() }, { merge: true });
  },

  // ── Transactions ────────────────────────────────────────
  createIfMissing: (id, data) => attendanceCreateIfMissing(id, data),

  bulkCreateIfMissing: async (rows) => {
    checkDb();
    let created = 0;
    let skipped = 0;
    for (const row of rows) {
      const id = row.id;
      const { id: _id, ...data } = row;
      if (await attendanceCreateIfMissing(id, data)) { created += 1; } else { skipped += 1; }
    }
    return { created, skipped };
  },

  clockInTx: async (id, patch, historyEntry) => {
    checkDb();
    return runTransaction(db, async (tx) => {
      const ref = doc(db, 'attendance', id);
      const snap = await tx.get(ref);
      const h = historyEntry || { at: Timestamp.now(), field: 'clockIn' };
      if (!snap.exists()) {
        tx.set(ref, { ...patch, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), history: [h] });
      } else {
        const existing = snap.data();
        const p = { ...patch };
        if (existing.clockIn) { delete p.clockIn; }
        tx.update(ref, attendanceHistoryPatch(existing, p, h));
      }
      return { id };
    });
  },

  clockOutTx: async (id, patch, historyEntry) => {
    checkDb();
    return runTransaction(db, async (tx) => {
      const ref = doc(db, 'attendance', id);
      const snap = await tx.get(ref);
      if (!snap.exists()) { throw new Error(`Attendance record ${id} not found`); }
      const existing = snap.data();
      const p = { ...patch };
      if (existing.clockOut) { delete p.clockOut; }
      const h = historyEntry || { at: Timestamp.now(), field: 'clockOut' };
      tx.update(ref, attendanceHistoryPatch(existing, p, h));
      return { id };
    });
  },

  updateWithHistoryTx: async (id, patch, historyEntry) => {
    checkDb();
    return runTransaction(db, async (tx) => {
      const ref = doc(db, 'attendance', id);
      const snap = await tx.get(ref);
      if (!snap.exists()) { throw new Error(`Attendance record ${id} not found`); }
      const existing = snap.data();
      tx.update(ref, attendanceHistoryPatch(existing, patch, historyEntry));
      return { id };
    });
  },

  applyAutoPatchTx: async (id, patch) => {
    checkDb();
    return runTransaction(db, async (tx) => {
      const ref = doc(db, 'attendance', id);
      const snap = await tx.get(ref);
      if (!snap.exists()) { return false; }
      const existing = snap.data();
      if (existing.source !== 'auto') { return false; }
      if (Array.isArray(existing.history) && existing.history.length > 0) { return false; }
      tx.update(ref, { ...patch, updatedAt: serverTimestamp() });
      return true;
    });
  },
};

export const IncidentsAPI = {
  getAll: () => getCollection('incidents', orderBy('createdAt', 'desc')),
  add: (data) => addDocument('incidents', { ...data, status: 'Open', createdAt: serverTimestamp() }),
  update: (id, data) => updateDocument('incidents', id, data),
  delete: (id) => deleteDocument('incidents', id),
  listen: (cb) => listenCollection('incidents', cb, orderBy('createdAt', 'desc')),
};

export const VehiclesAPI = {
  getAll: () => getCollection('vehicles'),
  add: (data) => addDocument('vehicles', data),
  update: (id, data) => updateDocument('vehicles', id, data),
  delete: (id) => deleteDocument('vehicles', id),
  listen: (cb) => listenCollection('vehicles', cb),
};

export const ShiftsAPI = {
  getAll: () => getCollection('shifts'),
  add: (data) => addDocument('shifts', data),
  update: (id, data) => updateDocument('shifts', id, data),
  delete: (id) => deleteDocument('shifts', id),
  listen: (cb) => listenCollection('shifts', cb),
};

export const VisitorsAPI = {
  getAll: () => getCollection('visitors'),
  add: (data) => addDocument('visitors', data),
  update: (id, data) => updateDocument('visitors', id, data),
  delete: (id) => deleteDocument('visitors', id),
  listen: (cb) => listenCollection('visitors', cb),
};

export const NotificationsAPI = {
  getAll: () => getCollection('notifications', orderBy('createdAt', 'desc'), limit(20)),
  listen: (cb) => listenCollection('notifications', cb, orderBy('createdAt', 'desc'), limit(20)),
  markRead: (id) => updateDocument('notifications', id, { read: true }),
  add: (data) => addDocument('notifications', { ...data, read: false, createdAt: serverTimestamp() }),
  delete: (id) => deleteDocument('notifications', id),
};

export const CompanyAPI = {
  get: () => getCollection('company', limit(1)).then((r) => r[0] || null),
  update: (data) => getCollection('company', limit(1)).then((r) => { if (r[0]) { return setDocument('company', r[0].id, data); } return addDocument('company', data); }),
  listen: (cb) => listenCollection('company', cb),
};

export const MarketingAPI = {
  getAll: () => getCollection('marketing', orderBy('createdAt', 'desc')),
  add: (data) => addDocument('marketing', { ...data, createdAt: serverTimestamp() }),
  update: (id, data) => updateDocument('marketing', id, data),
  delete: (id) => deleteDocument('marketing', id),
  listen: (cb) => listenCollection('marketing', cb, orderBy('createdAt', 'desc')),
};

export const UsersAPI = {
  getAll: () => getCollection('users'),
  add: (data) => addDocument('users', data),
  update: (id, data) => updateDocument('users', id, data),
  delete: (id) => deleteDocument('users', id),
  listen: (cb) => listenCollection('users', cb),
};

export const PatrolsAPI = {
  getAll: () => getCollection('patrols'),
  add: (data) => addDocument('patrols', data),
  update: (id, data) => updateDocument('patrols', id, data),
  delete: (id) => deleteDocument('patrols', id),
  listen: (cb) => listenCollection('patrols', cb),
};

export const HrAPI = {
  getEmployees: () => getCollection('employees'),
  getInterviews: () => getCollection('interviews'),
  addEmployee: (data) => addDocument('employees', data),
  updateEmployee: (id, data) => updateDocument('employees', id, data),
  deleteEmployee: (id) => deleteDocument('employees', id),
  addInterview: (data) => addDocument('interviews', data),
  deleteInterview: (id) => deleteDocument('interviews', id),
  listenEmployees: (cb) => listenCollection('employees', cb),
  listenInterviews: (cb) => listenCollection('interviews', cb),
};

export const FinanceAPI = {
  getInvoices: () => getCollection('invoices'),
  getQuotes: () => getCollection('quotes'),
  addInvoice: (data) => addDocument('invoices', data),
  addQuote: (data) => addDocument('quotes', data),
  updateInvoice: (id, data) => updateDocument('invoices', id, data),
  updateQuote: (id, data) => updateDocument('quotes', id, data),
  deleteInvoice: (id) => deleteDocument('invoices', id),
  deleteQuote: (id) => deleteDocument('quotes', id),
  listenInvoices: (cb) => listenCollection('invoices', cb),
  listenQuotes: (cb) => listenCollection('quotes', cb),
};

export const ComplaintsAPI = {
  getAll: () => getCollection('complaints'),
  add: (data) => addDocument('complaints', data),
  update: (id, data) => updateDocument('complaints', id, data),
  delete: (id) => deleteDocument('complaints', id),
  listen: (cb) => listenCollection('complaints', cb),
};

// ── Roster entries ────────────────────────────────────────
export const RosterAPI = {
  /** Fetch roster entries in [start, end] (inclusive 'YYYY-MM-DD'). Non-swallowing. */
  getForRange: async (start, end) => {
    checkDb();
    const q = query(collection(db, 'rosterEntries'), where('date', '>=', start), where('date', '<=', end));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  /** Live-listen to roster entries in [start, end]. Returns an unsubscribe fn. */
  listenForRange: (start, end, callback, onError) => {
    checkDb();
    const q = query(collection(db, 'rosterEntries'), where('date', '>=', start), where('date', '<=', end));
    return onSnapshot(
      q,
      (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => { if (onError) {onError(err);} else {console.error('[Roster] listenForRange failed:', err.message);} },
    );
  },

  /** Create or update a roster entry at a deterministic id (merge). */
  upsert: async (id, data) => {
    checkDb();
    await setDoc(doc(db, 'rosterEntries', id), { ...data, updatedAt: serverTimestamp() }, { merge: true });
  },

  /** Create a new roster entry with an auto-generated id. */
  add: async (data) => {
    checkDb();
    const r = await addDoc(collection(db, 'rosterEntries'), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    return r.id;
  },

  /** Update an existing roster entry (merge). */
  update: async (id, data) => {
    checkDb();
    await updateDoc(doc(db, 'rosterEntries', id), { ...data, updatedAt: serverTimestamp() });
  },

  /** Delete a roster entry. */
  delete: async (id) => {
    checkDb();
    await deleteDoc(doc(db, 'rosterEntries', id));
  },

  /** Write many roster entries in batches (≤400 writes/batch). Each entry carries its own deterministic id. */
  bulkSet: async (entries) => {
    checkDb();
    for (let i = 0; i < entries.length; i += 400) {
      const batch = writeBatch(db);
      for (const e of entries.slice(i, i + 400)) {
        const { id, ...data } = e;
        batch.set(doc(db, 'rosterEntries', id), { ...data, updatedAt: serverTimestamp() }, { merge: true });
      }
      await batch.commit();
    }
  },
};
