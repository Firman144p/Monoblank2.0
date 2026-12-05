import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CategoryBudget,
  FinanceTransaction,
  OfflineMutation,
  QueueCollection,
  SyncFailureInfo,
  WorkspaceNote,
  WorkspaceProject,
  WorkspaceRoutine,
} from '../types/workspace';
import { BLUEPRINT_LIMITS, getTodayISO } from '../utils/formatters';

function queueStorageKey(uid: string): string {
  return `monodesk_offline_queue_${uid}`;
}

function guestStorageKey(col: QueueCollection): string {
  return `monodesk_guest_${col}`;
}

export function loadOfflineQueue(uid: string): OfflineMutation[] {
  try {
    const raw = localStorage.getItem(queueStorageKey(uid));
    return raw ? (JSON.parse(raw) as OfflineMutation[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(uid: string, queue: OfflineMutation[]): void {
  try {
    localStorage.setItem(queueStorageKey(uid), JSON.stringify(queue));
  } catch {
    // Ignore storage quota issues
  }
}

export function enqueueOfflineMutation(uid: string, mutation: Omit<OfflineMutation, 'queueId' | 'queuedAt'>): OfflineMutation[] {
  const current = loadOfflineQueue(uid);
  const next: OfflineMutation[] = [
    ...current,
    {
      ...mutation,
      queueId: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      queuedAt: Date.now(),
    },
  ];
  saveOfflineQueue(uid, next);
  return next;
}

export function loadGuestData<T>(col: QueueCollection, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(guestStorageKey(col));
    return raw ? (JSON.parse(raw) as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export function saveGuestData<T>(col: QueueCollection, items: T[]): void {
  try {
    localStorage.setItem(guestStorageKey(col), JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function getInitialGuestWorkspaceData(): {
  notes: WorkspaceNote[];
  routines: WorkspaceRoutine[];
  projects: WorkspaceProject[];
  transactions: FinanceTransaction[];
  budgets: CategoryBudget[];
} {
  const today = getTodayISO();
  const now = Date.now();
  return {
    notes: [
      {
        id: 'note_demo_1',
        userId: 'guest',
        title: 'Catatan Rapat & Ide Cepat',
        content: '1. Prioritaskan sinkronisasi offline untuk Android.\n2. Cek batas pengeluaran kategori Makan & Minum minggu ini.\n3. Jadwalkan bimbingan Bab 3 pukul 14.00.',
        pinned: true,
        createdAt: now - 3600_000,
        updatedAt: now - 1200_000,
      },
      {
        id: 'note_demo_2',
        userId: 'guest',
        title: 'Daftar Bacaan Referensi',
        content: 'Local-first software architecture, CRDT basics, dan Firestore security rules patterns.',
        pinned: false,
        createdAt: now - 86400_000,
        updatedAt: now - 43200_000,
      },
    ],
    routines: [
      {
        id: 'rtn_demo_1',
        userId: 'guest',
        title: 'Tinjau agenda & prioritas hari ini (5 menit)',
        cadence: 'daily',
        completedDates: [today],
        sortOrder: 0,
        createdAt: now - 86400_000,
        updatedAt: now,
      },
      {
        id: 'rtn_demo_2',
        userId: 'guest',
        title: 'Blok fokus tanpa notifikasi (90 menit)',
        cadence: 'daily',
        completedDates: [],
        sortOrder: 1,
        createdAt: now - 86400_000,
        updatedAt: now,
      },
      {
        id: 'rtn_demo_3',
        userId: 'guest',
        title: 'Catat seluruh transaksi harian sebelum tidur',
        cadence: 'daily',
        completedDates: [],
        sortOrder: 2,
        createdAt: now - 86400_000,
        updatedAt: now,
      },
    ],
    projects: [
      {
        id: 'prj_demo_1',
        userId: 'guest',
        title: 'Integrasi PWA & Offline Queue',
        description: 'Pastikan seluruh catatan dan transaksi tetap tersimpan saat sinyal terputus di HP.',
        status: 'in_progress',
        priority: 'high',
        dueDate: today,
        createdAt: now - 86400_000,
        updatedAt: now,
      },
      {
        id: 'prj_demo_2',
        userId: 'guest',
        title: 'Finalisasi Materi Presentasi Sistem Terdistribusi',
        description: 'Lengkapi diagram alur dan contoh kasus konsistensi data.',
        status: 'todo',
        priority: 'medium',
        dueDate: today,
        createdAt: now - 86400_000,
        updatedAt: now,
      },
      {
        id: 'prj_demo_3',
        userId: 'guest',
        title: 'Audit Pengeluaran Langganan Digital',
        description: 'Evaluasi langganan yang tidak terpakai bulan ini.',
        status: 'done',
        priority: 'low',
        dueDate: '',
        createdAt: now - 172800_000,
        updatedAt: now - 3600_000,
      },
    ],
    transactions: [
      {
        id: 'trx_demo_1',
        userId: 'guest',
        type: 'income',
        amount: 4500000,
        category: 'Gaji & Honor',
        note: 'Honor proyek & tunjangan bulanan',
        date: `${today.slice(0, 7)}-01`,
        createdAt: now - 172800_000,
        updatedAt: now - 172800_000,
      },
      {
        id: 'trx_demo_2',
        userId: 'guest',
        type: 'expense',
        amount: 68000,
        category: 'Makan & Minum',
        note: 'Makan siang + kopi kerja',
        date: today,
        createdAt: now - 7200_000,
        updatedAt: now - 7200_000,
      },
      {
        id: 'trx_demo_3',
        userId: 'guest',
        type: 'expense',
        amount: 385000,
        category: 'Tagihan & Internet',
        note: 'Paket internet & cloud bulanan',
        date: today,
        createdAt: now - 3600_000,
        updatedAt: now - 3600_000,
      },
      {
        id: 'trx_demo_4',
        userId: 'guest',
        type: 'expense',
        amount: 145000,
        category: 'Transportasi',
        note: 'Isi saldo komuter & bensin mingguan',
        date: today,
        createdAt: now - 1800_000,
        updatedAt: now - 1800_000,
      },
    ],
    budgets: [
      { id: 'bdg_makan', userId: 'guest', category: 'Makan & Minum', monthlyLimit: 1200000, updatedAt: now },
      { id: 'bdg_transport', userId: 'guest', category: 'Transportasi', monthlyLimit: 500000, updatedAt: now },
      { id: 'bdg_tagihan', userId: 'guest', category: 'Tagihan & Internet', monthlyLimit: 600000, updatedAt: now },
      { id: 'bdg_belanja', userId: 'guest', category: 'Belanja Harian', monthlyLimit: 750000, updatedAt: now },
    ],
  };
}

function tsToMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export function clampPayloadForCollection(
  col: QueueCollection,
  uid: string,
  docId: string,
  data: Record<string, unknown>,
  isCreate: boolean
): Record<string, unknown> {
  if (col === 'notes') {
    const base: Record<string, unknown> = {
      title: String(data.title ?? '').slice(0, BLUEPRINT_LIMITS.NOTE_TITLE_MAX),
      content: String(data.content ?? '').slice(0, BLUEPRINT_LIMITS.NOTE_CONTENT_MAX),
      pinned: Boolean(data.pinned),
      updatedAt: serverTimestamp(),
    };
    if (isCreate) {
      return { id: docId, userId: uid, ...base, createdAt: serverTimestamp() };
    }
    return base;
  }

  if (col === 'routines') {
    const dates = Array.isArray(data.completedDates)
      ? data.completedDates.filter((d): d is string => typeof d === 'string' && d.length === 10).slice(-BLUEPRINT_LIMITS.ROUTINE_DATES_MAX)
      : [];
    if (isCreate) {
      return {
        id: docId,
        userId: uid,
        title: String(data.title ?? 'Rutinitas').slice(0, BLUEPRINT_LIMITS.ROUTINE_TITLE_MAX) || 'Rutinitas',
        cadence: 'daily',
        completedDates: dates,
        sortOrder: Math.max(0, Math.min(10000, Number(data.sortOrder ?? 0))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
    }
    if (Array.isArray(data.completedDates) && data.title === undefined) {
      return {
        completedDates: dates,
        updatedAt: serverTimestamp(),
      };
    }
    return {
      title: String(data.title ?? 'Rutinitas').slice(0, BLUEPRINT_LIMITS.ROUTINE_TITLE_MAX) || 'Rutinitas',
      sortOrder: Math.max(0, Math.min(10000, Number(data.sortOrder ?? 0))),
      updatedAt: serverTimestamp(),
    };
  }

  if (col === 'projects') {
    const status = data.status === 'in_progress' || data.status === 'done' ? data.status : 'todo';
    const priority = data.priority === 'low' || data.priority === 'high' ? data.priority : 'medium';
    const dueDate = typeof data.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.dueDate) ? data.dueDate : '';
    if (isCreate) {
      return {
        id: docId,
        userId: uid,
        title: String(data.title ?? 'Proyek').slice(0, BLUEPRINT_LIMITS.PROJECT_TITLE_MAX) || 'Proyek',
        description: String(data.description ?? '').slice(0, BLUEPRINT_LIMITS.PROJECT_DESC_MAX),
        status,
        priority,
        dueDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
    }
    if (data.title === undefined && data.status !== undefined) {
      return { status, updatedAt: serverTimestamp() };
    }
    return {
      title: String(data.title ?? 'Proyek').slice(0, BLUEPRINT_LIMITS.PROJECT_TITLE_MAX) || 'Proyek',
      description: String(data.description ?? '').slice(0, BLUEPRINT_LIMITS.PROJECT_DESC_MAX),
      status,
      priority,
      dueDate,
      updatedAt: serverTimestamp(),
    };
  }

  if (col === 'transactions') {
    const type = data.type === 'income' ? 'income' : 'expense';
    const amount = Math.max(1, Math.min(BLUEPRINT_LIMITS.FINANCE_AMOUNT_MAX, Math.round(Number(data.amount ?? 1))));
    const date = typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date) ? data.date : getTodayISO();
    const base: Record<string, unknown> = {
      type,
      amount,
      category: String(data.category ?? 'Lainnya').slice(0, BLUEPRINT_LIMITS.FINANCE_CAT_MAX) || 'Lainnya',
      note: String(data.note ?? '').slice(0, BLUEPRINT_LIMITS.FINANCE_NOTE_MAX),
      date,
      updatedAt: serverTimestamp(),
    };
    if (isCreate) {
      return { id: docId, userId: uid, ...base, createdAt: serverTimestamp() };
    }
    return base;
  }

  // categoryBudgets
  const base: Record<string, unknown> = {
    category: String(data.category ?? 'Lainnya').slice(0, BLUEPRINT_LIMITS.FINANCE_CAT_MAX) || 'Lainnya',
    monthlyLimit: Math.max(0, Math.min(BLUEPRINT_LIMITS.FINANCE_AMOUNT_MAX, Math.round(Number(data.monthlyLimit ?? 0)))),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    return { id: docId, userId: uid, ...base };
  }
  return base;
}

export async function syncUserProfileToFirestore(uid: string, displayName: string, email: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        uid,
        displayName: (displayName || 'Pengguna MonoDesk').slice(0, 120),
        email: (email || '').slice(0, 200),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function executeFirestoreMutation(
  uid: string,
  col: QueueCollection,
  docId: string,
  action: 'upsert' | 'delete',
  payload?: Record<string, unknown>,
  isCreate = false
): Promise<void> {
  const path = `users/${uid}/${col}/${docId}`;
  const ref = doc(db, 'users', uid, col, docId);
  try {
    if (action === 'delete') {
      await deleteDoc(ref);
      return;
    }
    const sanitized = clampPayloadForCollection(col, uid, docId, payload || {}, isCreate);
    if (isCreate) {
      await setDoc(ref, sanitized);
    } else {
      await updateDoc(ref, sanitized);
    }
  } catch (err) {
    handleFirestoreError(err, action === 'delete' ? OperationType.DELETE : isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export function classifySyncError(err: unknown, fallbackPath?: string): SyncFailureInfo {
  const rawMessage = err instanceof Error ? err.message : String(err);
  let innerError = rawMessage;
  let path = fallbackPath;

  try {
    const parsed = JSON.parse(rawMessage) as { error?: string; path?: string };
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        innerError = parsed.error;
      }
      if (typeof parsed.path === 'string' && parsed.path.trim()) {
        path = parsed.path;
      }
    }
  } catch {
    // Plain error string
  }

  const lower = innerError.toLowerCase();
  const timestamp = Date.now();

  if (
    lower.includes('permission-denied') ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('unauthorized')
  ) {
    return {
      code: 'unauthorized',
      label: 'Unauthorized / Izin Firestore Ditolak',
      detail: 'Akun tidak memiliki izin akses untuk menyimpan atau membaca koleksi ini.',
      path,
      timestamp,
    };
  }

  if (lower.includes('unauthenticated') || lower.includes('auth') && lower.includes('expired')) {
    return {
      code: 'unauthenticated',
      label: 'Sesi Login Kedaluwarsa',
      detail: 'Silakan masuk ulang dengan akun Google untuk melanjutkan sinkronisasi.',
      path,
      timestamp,
    };
  }

  if (lower.includes('deadline-exceeded') || lower.includes('timeout') || lower.includes('timed out')) {
    return {
      code: 'timeout',
      label: 'Network Timeout',
      detail: 'Permintaan ke Cloud Firestore melewati batas waktu. Periksa kestabilan koneksi.',
      path,
      timestamp,
    };
  }

  if (
    lower.includes('unavailable') ||
    lower.includes('offline') ||
    lower.includes('network') ||
    lower.includes('failed to fetch')
  ) {
    return {
      code: 'network',
      label: 'Jaringan / Server Tidak Terjangkau',
      detail: 'Koneksi ke server Firestore terputus; perubahan tetap aman di antrean lokal.',
      path,
      timestamp,
    };
  }

  if (lower.includes('invalid-argument') || lower.includes('failed-precondition')) {
    return {
      code: 'validation',
      label: 'Validasi Data Gagal',
      detail: innerError,
      path,
      timestamp,
    };
  }

  return {
    code: 'unknown',
    label: 'Gangguan Sinkronisasi',
    detail: innerError || 'Terjadi kesalahan saat menyinkronkan data ke Cloud Firestore.',
    path,
    timestamp,
  };
}

export async function flushOfflineQueue(
  uid: string
): Promise<{ flushed: number; remaining: OfflineMutation[]; lastError: SyncFailureInfo | null }> {
  const queue = loadOfflineQueue(uid);
  if (queue.length === 0) return { flushed: 0, remaining: [], lastError: null };

  let flushed = 0;
  const remaining: OfflineMutation[] = [];
  let lastError: SyncFailureInfo | null = null;

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    try {
      await executeFirestoreMutation(uid, item.collection, item.docId, item.action, item.payload, Boolean(item.isCreate));
      flushed++;
    } catch (err) {
      lastError = classifySyncError(err, `users/${uid}/${item.collection}/${item.docId}`);
      remaining.push(...queue.slice(i));
      break;
    }
  }
  saveOfflineQueue(uid, remaining);
  return { flushed, remaining, lastError };
}

export function subscribeUserCollections(
  uid: string,
  handlers: {
    onNotes: (items: WorkspaceNote[]) => void;
    onRoutines: (items: WorkspaceRoutine[]) => void;
    onProjects: (items: WorkspaceProject[]) => void;
    onTransactions: (items: FinanceTransaction[]) => void;
    onBudgets: (items: CategoryBudget[]) => void;
    onError: (err: Error) => void;
  }
): () => void {
  const unsubNotes = onSnapshot(
    query(collection(db, 'users', uid, 'notes'), where('userId', '==', uid)),
    (snap) => {
      const items: WorkspaceNote[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || uid),
          title: String(data.title || ''),
          content: String(data.content || ''),
          pinned: Boolean(data.pinned),
          createdAt: tsToMillis(data.createdAt),
          updatedAt: tsToMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
      handlers.onNotes(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/notes`);
      } catch (wrapped) {
        handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubRoutines = onSnapshot(
    query(collection(db, 'users', uid, 'routines'), where('userId', '==', uid)),
    (snap) => {
      const items: WorkspaceRoutine[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || uid),
          title: String(data.title || ''),
          cadence: 'daily',
          completedDates: Array.isArray(data.completedDates) ? data.completedDates.map(String) : [],
          sortOrder: Number(data.sortOrder ?? 0),
          createdAt: tsToMillis(data.createdAt),
          updatedAt: tsToMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
      handlers.onRoutines(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/routines`);
      } catch (wrapped) {
        handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubProjects = onSnapshot(
    query(collection(db, 'users', uid, 'projects'), where('userId', '==', uid)),
    (snap) => {
      const items: WorkspaceProject[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || uid),
          title: String(data.title || ''),
          description: String(data.description || ''),
          status: data.status === 'in_progress' || data.status === 'done' ? data.status : 'todo',
          priority: data.priority === 'low' || data.priority === 'high' ? data.priority : 'medium',
          dueDate: String(data.dueDate || ''),
          createdAt: tsToMillis(data.createdAt),
          updatedAt: tsToMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      handlers.onProjects(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/projects`);
      } catch (wrapped) {
        handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubTransactions = onSnapshot(
    query(collection(db, 'users', uid, 'transactions'), where('userId', '==', uid)),
    (snap) => {
      const items: FinanceTransaction[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || uid),
          type: data.type === 'income' ? 'income' : 'expense',
          amount: Number(data.amount ?? 0),
          category: String(data.category || 'Lainnya'),
          note: String(data.note || ''),
          date: String(data.date || getTodayISO()),
          createdAt: tsToMillis(data.createdAt),
          updatedAt: tsToMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
      handlers.onTransactions(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`);
      } catch (wrapped) {
        handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubBudgets = onSnapshot(
    query(collection(db, 'users', uid, 'categoryBudgets'), where('userId', '==', uid)),
    (snap) => {
      const items: CategoryBudget[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || uid),
          category: String(data.category || ''),
          monthlyLimit: Number(data.monthlyLimit ?? 0),
          updatedAt: tsToMillis(data.updatedAt),
        };
      });
      handlers.onBudgets(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/categoryBudgets`);
      } catch (wrapped) {
        handlers.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  return () => {
    unsubNotes();
    unsubRoutines();
    unsubProjects();
    unsubTransactions();
    unsubBudgets();
  };
}

export function clearUserLocalStorage(uid?: string): void {
  try {
    if (uid) {
      localStorage.removeItem(queueStorageKey(uid));
    }
    const cols: QueueCollection[] = ['notes', 'routines', 'projects', 'transactions', 'categoryBudgets'];
    for (const col of cols) {
      localStorage.removeItem(guestStorageKey(col));
    }
    localStorage.removeItem('monodesk_ai_consent_v1');
  } catch {
    // Ignore storage errors
  }
}

export async function deleteAllUserFirestoreData(uid: string): Promise<void> {
  const cols: QueueCollection[] = ['notes', 'routines', 'projects', 'transactions', 'categoryBudgets'];
  for (const col of cols) {
    try {
      const snap = await getDocs(query(collection(db, 'users', uid, col), where('userId', '==', uid)));
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        for (const d of docs.slice(i, i + 400)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/${col}`);
    }
  }

  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }

  clearUserLocalStorage(uid);
}
