import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CalendarCheck2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookPen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { EditEventModal } from './components/EditEventModal';
import { GeminiAssistantPanel } from './components/GeminiAssistantPanel';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickAddModal } from './components/QuickAddModal';
import { SyncBadge } from './components/SyncBadge';
import { FinanceTrackerView } from './components/views/FinanceTrackerView';
import { ProjectBoardView } from './components/views/ProjectBoardView';
import { ScratchpadRoutinesView } from './components/views/ScratchpadRoutinesView';
import { TodayHubView } from './components/views/TodayHubView';
import { WorkspaceGoogleView } from './components/views/WorkspaceGoogleView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  getAccessToken,
  reauthorizeWorkspaceScopes,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './lib/firebase';
import {
  fetchDailyBriefing,
  sendAssistantChat,
  WorkspaceContextSummary,
} from './services/geminiClient';
import {
  createLiveCalendarEvent,
  createLiveGmailDraft,
  createLiveTask,
  deleteLiveCalendarEvent,
  deleteLiveTask,
  fetchAllGoogleWorkspace,
  getInitialPreviewWorkspaceData,
  toggleLiveTask,
  updateLiveCalendarEvent,
} from './services/googleWorkspace';
import {
  classifySyncError,
  enqueueOfflineMutation,
  executeFirestoreMutation,
  flushOfflineQueue,
  getInitialGuestWorkspaceData,
  loadGuestData,
  loadOfflineQueue,
  saveGuestData,
  subscribeUserCollections,
  syncUserProfileToFirestore,
} from './services/syncEngine';
import {
  AppSection,
  CalendarEventItem,
  CategoryBudget,
  ClassroomAnnouncement,
  ClassroomCourse,
  ClassroomCourseWork,
  FinanceTransaction,
  GeminiChatMessage,
  GeminiDailyBriefing,
  GmailMessageSummary,
  GoogleSubTab,
  GoogleTaskItem,
  ProjectPriority,
  ProjectStatus,
  QueueCollection,
  SyncFailureInfo,
  SyncState,
  TextToActionProposal,
  TransactionType,
  WorkspaceNote,
  WorkspaceProject,
  WorkspaceRoutine,
} from './types/workspace';
import {
  BLUEPRINT_LIMITS,
  generateSafeId,
  getCurrentMonthISO,
  getTodayISO,
} from './utils/formatters';

interface PendingConfirmation {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

export default function App() {
  const isOnline = useOnlineStatus();

  // Navigation & Responsive Panels
  const [section, setSection] = useState<AppSection>('today');
  const [googleTab, setGoogleTab] = useState<GoogleSubTab>('calendar');
  const [desktopGeminiOpen, setDesktopGeminiOpen] = useState(true);
  const [mobileGeminiOpen, setMobileGeminiOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  // Auth & Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('synced');
  const [pendingCount, setPendingCount] = useState(0);
  const [syncError, setSyncError] = useState<SyncFailureInfo | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Firestore Workspace Collections
  const guestDefaults = useMemo(() => getInitialGuestWorkspaceData(), []);
  const [notes, setNotes] = useState<WorkspaceNote[]>(() =>
    loadGuestData<WorkspaceNote>('notes', guestDefaults.notes)
  );
  const [routines, setRoutines] = useState<WorkspaceRoutine[]>(() =>
    loadGuestData<WorkspaceRoutine>('routines', guestDefaults.routines)
  );
  const [projects, setProjects] = useState<WorkspaceProject[]>(() =>
    loadGuestData<WorkspaceProject>('projects', guestDefaults.projects)
  );
  const [transactions, setTransactions] = useState<FinanceTransaction[]>(() =>
    loadGuestData<FinanceTransaction>('transactions', guestDefaults.transactions)
  );
  const [budgets, setBudgets] = useState<CategoryBudget[]>(() =>
    loadGuestData<CategoryBudget>('categoryBudgets', guestDefaults.budgets)
  );

  // Google Workspace State (Live OAuth or Preview Mode)
  const initialPreview = useMemo(() => getInitialPreviewWorkspaceData(), []);
  const [isPreviewMode, setIsPreviewMode] = useState(true);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [googleWarnings, setGoogleWarnings] = useState<string[]>([]);
  const [events, setEvents] = useState<CalendarEventItem[]>(initialPreview.events);
  const [tasks, setTasks] = useState<GoogleTaskItem[]>(initialPreview.tasks);
  const [courses, setCourses] = useState<ClassroomCourse[]>(initialPreview.courses);
  const [announcements, setAnnouncements] = useState<ClassroomAnnouncement[]>(
    initialPreview.announcements
  );
  const [courseWork, setCourseWork] = useState<ClassroomCourseWork[]>(initialPreview.courseWork);
  const [emails, setEmails] = useState<GmailMessageSummary[]>(initialPreview.emails);

  // Gemini Briefing, Chat & Draft Target
  const [briefing, setBriefing] = useState<GeminiDailyBriefing | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);
  const [targetEmailForDraft, setTargetEmailForDraft] = useState<GmailMessageSummary | null>(null);
  const [chatMessages, setChatMessages] = useState<GeminiChatMessage[]>([]);
  const [chatMode, setChatMode] = useState<'chat' | 'breakdown' | 'email_draft' | 'finance_insight'>('chat');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedChat, setLastFailedChat] = useState<{
    message: string;
    mode: 'chat' | 'breakdown' | 'email_draft' | 'finance_insight';
  } | null>(null);

  // Confirmation & Edit Modals
  const [confirmState, setConfirmState] = useState<PendingConfirmation | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventItem | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, msg.length > 60 ? 6000 : 3500);
  }, []);

  // Load Google Workspace data if token exists
  const loadGoogleData = useCallback(
    async (token: string | null) => {
      if (!token) {
        setIsPreviewMode(true);
        return;
      }
      setLoadingGoogle(true);
      try {
        const snapshot = await fetchAllGoogleWorkspace(token);
        setEvents(snapshot.events);
        setTasks(snapshot.tasks);
        setCourses(snapshot.courses);
        setAnnouncements(snapshot.announcements);
        setCourseWork(snapshot.courseWork);
        setEmails(snapshot.emails);
        setGoogleWarnings(snapshot.warnings);
        setIsPreviewMode(false);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal memuat Google Workspace.');
      } finally {
        setLoadingGoogle(false);
      }
    },
    [showToast]
  );

  // Auth listener
  useEffect(() => {
    return subscribeAuth((authUser, token) => {
      setUser(authUser);
      if (authUser) {
        setPendingCount(loadOfflineQueue(authUser.uid).length);
        void syncUserProfileToFirestore(
          authUser.uid,
          authUser.displayName || 'Pengguna MonoDesk',
          authUser.email || ''
        ).catch((err) => {
          setSyncError(classifySyncError(err, `users/${authUser.uid}`));
        });
        if (token) {
          void loadGoogleData(token);
        } else {
          setIsPreviewMode(true);
        }
      } else {
        setPendingCount(0);
        setSyncError(null);
        setIsPreviewMode(true);
        setNotes(loadGuestData<WorkspaceNote>('notes', guestDefaults.notes));
        setRoutines(loadGuestData<WorkspaceRoutine>('routines', guestDefaults.routines));
        setProjects(loadGuestData<WorkspaceProject>('projects', guestDefaults.projects));
        setTransactions(
          loadGuestData<FinanceTransaction>('transactions', guestDefaults.transactions)
        );
        setBudgets(loadGuestData<CategoryBudget>('categoryBudgets', guestDefaults.budgets));
      }
    });
  }, [guestDefaults, loadGoogleData]);

  // Firestore Realtime Subscriptions when signed in
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeUserCollections(user.uid, {
      onNotes: setNotes,
      onRoutines: setRoutines,
      onProjects: setProjects,
      onTransactions: setTransactions,
      onBudgets: setBudgets,
      onError: (err) => {
        const info = classifySyncError(err);
        setSyncError(info);
        showToast(`${info.label}: ${info.detail}`);
      },
    });
    return unsub;
  }, [user, showToast]);

  // Sync status & automatic flush when coming back online
  const runQueueFlush = useCallback(async () => {
    if (!user) return;
    if (!isOnline) {
      setSyncState('offline');
      setSyncError({
        code: 'network',
        label: 'Perangkat Offline',
        detail: 'Tidak ada koneksi internet; antrean akan dikirim otomatis saat online.',
        timestamp: Date.now(),
      });
      return;
    }
    const current = loadOfflineQueue(user.uid);
    if (current.length === 0) {
      setPendingCount(0);
      setSyncError(null);
      setSyncState('synced');
      return;
    }
    setSyncState('syncing');
    const result = await flushOfflineQueue(user.uid);
    setPendingCount(result.remaining.length);
    if (result.remaining.length > 0) {
      setSyncState('offline');
      if (result.lastError) {
        setSyncError(result.lastError);
        showToast(`Sinkronisasi gagal (${result.lastError.label}).`);
      }
    } else {
      setSyncError(null);
      setSyncState('synced');
    }
    if (result.flushed > 0) {
      showToast(`${result.flushed} perubahan offline berhasil disinkronkan.`);
    }
  }, [user, isOnline, showToast]);

  useEffect(() => {
    if (!isOnline) {
      setSyncState('offline');
      setSyncError((prev) =>
        prev && prev.code !== 'network'
          ? prev
          : {
              code: 'network',
              label: 'Perangkat Offline',
              detail: 'Koneksi terputus. Perubahan disimpan ke antrean lokal.',
              timestamp: Date.now(),
            }
      );
      return;
    }
    if (user) {
      void runQueueFlush();
    } else {
      setSyncError(null);
      setSyncState('synced');
    }
  }, [isOnline, user, runQueueFlush]);

  // Helper to persist Firestore or Guest + Offline Queue
  const commitWorkspaceMutation = useCallback(
    async (
      col: QueueCollection,
      docId: string,
      action: 'upsert' | 'delete',
      payload?: Record<string, unknown>,
      isCreate = false
    ) => {
      if (!user) {
        // Guest local mode
        return;
      }
      if (!isOnline) {
        const nextQueue = enqueueOfflineMutation(user.uid, {
          collection: col,
          docId,
          action,
          payload,
          isCreate,
        });
        setPendingCount(nextQueue.length);
        setSyncState('offline');
        setSyncError({
          code: 'network',
          label: 'Perangkat Offline',
          detail: 'Perubahan disimpan ke antrean lokal menunggu koneksi.',
          path: `users/${user.uid}/${col}/${docId}`,
          timestamp: Date.now(),
        });
        showToast('Offline: perubahan disimpan ke antrean lokal.');
        return;
      }
      setSyncState('syncing');
      try {
        await executeFirestoreMutation(user.uid, col, docId, action, payload, isCreate);
        setSyncError(null);
        setSyncState('synced');
      } catch (err) {
        const failure = classifySyncError(err, `users/${user.uid}/${col}/${docId}`);
        setSyncError(failure);
        const nextQueue = enqueueOfflineMutation(user.uid, {
          collection: col,
          docId,
          action,
          payload,
          isCreate,
        });
        setPendingCount(nextQueue.length);
        setSyncState('offline');
        showToast(`Sinkronisasi tertunda: ${failure.label}`);
      }
    },
    [user, isOnline, showToast]
  );

  // Sync guest local storage whenever guest items mutate
  useEffect(() => {
    if (!user) saveGuestData('notes', notes);
  }, [user, notes]);
  useEffect(() => {
    if (!user) saveGuestData('routines', routines);
  }, [user, routines]);
  useEffect(() => {
    if (!user) saveGuestData('projects', projects);
  }, [user, projects]);
  useEffect(() => {
    if (!user) saveGuestData('transactions', transactions);
  }, [user, transactions]);
  useEffect(() => {
    if (!user) saveGuestData('categoryBudgets', budgets);
  }, [user, budgets]);

  // --- Auth Handlers ---
  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      const { accessToken } = await signInWithGoogle();
      if (accessToken) {
        await loadGoogleData(accessToken);
      }
      showToast('Berhasil masuk dengan akun Google.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleConnectGoogle = async () => {
    setAuthLoading(true);
    try {
      const { accessToken } = await reauthorizeWorkspaceScopes();
      if (accessToken) {
        await loadGoogleData(accessToken);
        showToast('Google Workspace terhubung.');
      } else {
        showToast('Izin akses Google belum diberikan; Mode Preview tetap aktif.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghubungkan Google Workspace.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    const preview = getInitialPreviewWorkspaceData();
    setEvents(preview.events);
    setTasks(preview.tasks);
    setCourses(preview.courses);
    setAnnouncements(preview.announcements);
    setCourseWork(preview.courseWork);
    setEmails(preview.emails);
    setIsPreviewMode(true);
    showToast('Keluar dari akun.');
  };

  // --- Workspace CRUD Handlers ---
  const handleCreateNote = async (title: string, content: string): Promise<WorkspaceNote> => {
    const id = generateSafeId('note');
    const now = Date.now();
    const item: WorkspaceNote = {
      id,
      userId: user?.uid || 'guest',
      title: title.slice(0, BLUEPRINT_LIMITS.NOTE_TITLE_MAX),
      content: content.slice(0, BLUEPRINT_LIMITS.NOTE_CONTENT_MAX),
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [item, ...prev]);
    await commitWorkspaceMutation('notes', id, 'upsert', { ...item }, true);
    return item;
  };

  const handleUpdateNote = async (
    id: string,
    patch: Partial<Pick<WorkspaceNote, 'title' | 'content' | 'pinned'>>
  ) => {
    const current = notes.find((n) => n.id === id);
    if (!current) return;
    const updated = { ...current, ...patch, updatedAt: Date.now() };
    setNotes((prev) =>
      prev
        .map((n) => (n.id === id ? updated : n))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
    );
    await commitWorkspaceMutation(
      'notes',
      id,
      'upsert',
      { title: updated.title, content: updated.content, pinned: updated.pinned },
      false
    );
  };

  const handleDeleteNote = (note: WorkspaceNote) => {
    setConfirmState({
      title: 'Hapus Catatan?',
      description: `Catatan "${note.title || 'Tanpa judul'}" akan dihapus secara permanen.`,
      confirmLabel: 'Hapus Catatan',
      destructive: true,
      onConfirm: async () => {
        setNotes((prev) => prev.filter((n) => n.id !== note.id));
        await commitWorkspaceMutation('notes', note.id, 'delete');
      },
    });
  };

  const handleCreateRoutine = async (title: string) => {
    const id = generateSafeId('rtn');
    const now = Date.now();
    const item: WorkspaceRoutine = {
      id,
      userId: user?.uid || 'guest',
      title: title.slice(0, BLUEPRINT_LIMITS.ROUTINE_TITLE_MAX),
      cadence: 'daily',
      completedDates: [],
      sortOrder: routines.length,
      createdAt: now,
      updatedAt: now,
    };
    setRoutines((prev) => [...prev, item]);
    await commitWorkspaceMutation('routines', id, 'upsert', { ...item }, true);
  };

  const handleToggleRoutineToday = async (routine: WorkspaceRoutine) => {
    const today = getTodayISO();
    const exists = routine.completedDates.includes(today);
    const nextDates = (
      exists
        ? routine.completedDates.filter((d) => d !== today)
        : [...routine.completedDates, today]
    ).slice(-BLUEPRINT_LIMITS.ROUTINE_DATES_MAX);

    setRoutines((prev) =>
      prev.map((r) => (r.id === routine.id ? { ...r, completedDates: nextDates, updatedAt: Date.now() } : r))
    );
    await commitWorkspaceMutation('routines', routine.id, 'upsert', { completedDates: nextDates }, false);
  };

  const handleDeleteRoutine = (routine: WorkspaceRoutine) => {
    setConfirmState({
      title: 'Hapus Rutinitas?',
      description: `Rutinitas "${routine.title}" akan dihapus dari daftar harian Anda.`,
      confirmLabel: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        setRoutines((prev) => prev.filter((r) => r.id !== routine.id));
        await commitWorkspaceMutation('routines', routine.id, 'delete');
      },
    });
  };

  const handleCreateProject = async (data: {
    title: string;
    description: string;
    priority: ProjectPriority;
    dueDate: string;
  }) => {
    const id = generateSafeId('prj');
    const now = Date.now();
    const item: WorkspaceProject = {
      id,
      userId: user?.uid || 'guest',
      title: data.title.slice(0, BLUEPRINT_LIMITS.PROJECT_TITLE_MAX),
      description: data.description.slice(0, BLUEPRINT_LIMITS.PROJECT_DESC_MAX),
      status: 'todo',
      priority: data.priority,
      dueDate: data.dueDate,
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [item, ...prev]);
    await commitWorkspaceMutation('projects', id, 'upsert', { ...item }, true);
  };

  const handleMoveProjectStatus = async (project: WorkspaceProject, nextStatus: ProjectStatus) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === project.id ? { ...p, status: nextStatus, updatedAt: Date.now() } : p))
    );
    await commitWorkspaceMutation('projects', project.id, 'upsert', { status: nextStatus }, false);
  };

  const handleDeleteProject = (project: WorkspaceProject) => {
    setConfirmState({
      title: 'Hapus Item Proyek?',
      description: `Proyek "${project.title}" akan dihapus dari papan proyek.`,
      confirmLabel: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        setProjects((prev) => prev.filter((p) => p.id !== project.id));
        await commitWorkspaceMutation('projects', project.id, 'delete');
      },
    });
  };

  const handleCreateTransaction = async (data: {
    type: TransactionType;
    amount: number;
    category: string;
    note: string;
    date: string;
  }) => {
    const id = generateSafeId('trx');
    const now = Date.now();
    const item: FinanceTransaction = {
      id,
      userId: user?.uid || 'guest',
      type: data.type,
      amount: data.amount,
      category: data.category.slice(0, BLUEPRINT_LIMITS.FINANCE_CAT_MAX),
      note: data.note.slice(0, BLUEPRINT_LIMITS.FINANCE_NOTE_MAX),
      date: data.date,
      createdAt: now,
      updatedAt: now,
    };
    setTransactions((prev) => [item, ...prev]);
    await commitWorkspaceMutation('transactions', id, 'upsert', { ...item }, true);
    showToast('Transaksi dicatat.');
  };

  const handleDeleteTransaction = (tx: FinanceTransaction) => {
    setConfirmState({
      title: 'Hapus Transaksi?',
      description: `Transaksi ${tx.category} (${tx.note || tx.date}) akan dihapus.`,
      confirmLabel: 'Hapus',
      destructive: true,
      onConfirm: async () => {
        setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
        await commitWorkspaceMutation('transactions', tx.id, 'delete');
      },
    });
  };

  const handleUpsertCategoryBudget = async (category: string, monthlyLimit: number) => {
    const existing = budgets.find((b) => b.category === category);
    const id = existing ? existing.id : generateSafeId('bdg');
    const now = Date.now();
    const nextItem: CategoryBudget = {
      id,
      userId: user?.uid || 'guest',
      category,
      monthlyLimit,
      updatedAt: now,
    };
    setBudgets((prev) =>
      existing ? prev.map((b) => (b.id === id ? nextItem : b)) : [...prev, nextItem]
    );
    await commitWorkspaceMutation('categoryBudgets', id, 'upsert', { ...nextItem }, !existing);
    showToast(`Batas anggaran ${category} diperbarui.`);
  };

  // --- Google Workspace Action Handlers (with ConfirmModal for edits/deletes/drafts) ---
  const handleAddEvent = async (data: {
    summary: string;
    date: string;
    startTime: string;
    endTime: string;
    description?: string;
  }) => {
    const token = getAccessToken();
    if (!token || isPreviewMode) {
      const created: CalendarEventItem = {
        id: generateSafeId('evt'),
        summary: data.summary,
        description: data.description,
        start: `${data.date}T${data.startTime}:00`,
        end: `${data.date}T${data.endTime}:00`,
        allDay: false,
      };
      setEvents((prev) => [...prev, created].sort((a, b) => a.start.localeCompare(b.start)));
      showToast('Jadwal ditambahkan (Preview Mode).');
      return;
    }
    const created = await createLiveCalendarEvent(token, data);
    setEvents((prev) => [...prev, created].sort((a, b) => a.start.localeCompare(b.start)));
    showToast('Event disimpan ke Google Calendar.');
  };

  const handleRequestDeleteEvent = (ev: CalendarEventItem) => {
    setConfirmState({
      title: 'Hapus Event Google Calendar?',
      description: `Event "${ev.summary}" akan dihapus dari kalender Anda.`,
      confirmLabel: 'Hapus Event',
      destructive: true,
      onConfirm: async () => {
        const token = getAccessToken();
        if (token && !isPreviewMode) {
          await deleteLiveCalendarEvent(token, ev.id);
        }
        setEvents((prev) => prev.filter((e) => e.id !== ev.id));
        showToast('Event Calendar dihapus.');
      },
    });
  };

  const handleAddTask = async (data: {
    title: string;
    due?: string;
    notes?: string;
    sourceLabel?: string;
  }) => {
    const token = getAccessToken();
    if (!token || isPreviewMode) {
      const created: GoogleTaskItem = {
        id: generateSafeId('tsk'),
        listId: '@default',
        title: data.title,
        due: data.due,
        notes: data.notes,
        status: 'needsAction',
        sourceLabel: data.sourceLabel,
      };
      setTasks((prev) => [created, ...prev]);
      showToast('Task ditambahkan (Preview Mode).');
      return;
    }
    const created = await createLiveTask(token, data);
    setTasks((prev) => [{ ...created, sourceLabel: data.sourceLabel }, ...prev]);
    showToast('Task ditambahkan ke Google Tasks.');
  };

  const handleToggleTask = async (task: GoogleTaskItem) => {
    const nextCompleted = task.status !== 'completed';
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id ? { ...t, status: nextCompleted ? 'completed' : 'needsAction' } : t
      )
    );
    const token = getAccessToken();
    if (token && !isPreviewMode) {
      await toggleLiveTask(token, task.id, nextCompleted);
    }
  };

  const handleRequestDeleteTask = (task: GoogleTaskItem) => {
    setConfirmState({
      title: 'Hapus Tugas Google Tasks?',
      description: `Tugas "${task.title}" akan dihapus permanen.`,
      confirmLabel: 'Hapus Tugas',
      destructive: true,
      onConfirm: async () => {
        const token = getAccessToken();
        if (token && !isPreviewMode) {
          await deleteLiveTask(token, task.id);
        }
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
        showToast('Tugas dihapus.');
      },
    });
  };

  const handleConvertCourseWorkToTask = async (cw: ClassroomCourseWork) => {
    await handleAddTask({
      title: `[${cw.courseName}] ${cw.title}`,
      due: cw.dueDate,
      notes: cw.description,
      sourceLabel: 'Google Classroom',
    });
    setCourseWork((prev) =>
      prev.map((item) => (item.id === cw.id ? { ...item, convertedToTask: true } : item))
    );
    showToast(`"${cw.title}" ditambahkan ke Google Tasks.`);
  };

  const handleRequestSaveGmailDraft = (draft: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
  }) => {
    setConfirmState({
      title: 'Simpan Draf Balasan Gmail?',
      description: `Draf email kepada "${draft.to}" dengan subjek "${draft.subject}" akan disimpan ke kotak Draft Gmail Anda.`,
      confirmLabel: 'Simpan Draft',
      onConfirm: async () => {
        const token = getAccessToken();
        if (token && !isPreviewMode) {
          await createLiveGmailDraft(token, draft);
          showToast('Draft tersimpan di Gmail.');
        } else {
          showToast('Draft balasan tersimpan (Preview Mode).');
        }
      },
    });
  };

  // --- Context Snapshot for Gemini ---
  const geminiContext: WorkspaceContextSummary = useMemo(() => {
    const currentMonth = getCurrentMonthISO();
    const monthTxs = transactions.filter((t) => t.date.startsWith(currentMonth));
    let totalIncome = 0;
    let totalExpense = 0;
    const catSpent: Record<string, number> = {};
    for (const tx of monthTxs) {
      if (tx.type === 'income') totalIncome += tx.amount;
      else {
        totalExpense += tx.amount;
        catSpent[tx.category] = (catSpent[tx.category] || 0) + tx.amount;
      }
    }
    const totalLimit = budgets.reduce((s, b) => s + b.monthlyLimit, 0);
    return {
      todayDate: getTodayISO(),
      events: events.slice(0, 8).map((e) => ({ summary: e.summary, start: e.start, end: e.end })),
      tasks: tasks
        .filter((t) => t.status !== 'completed')
        .slice(0, 10)
        .map((t) => ({ title: t.title, due: t.due, status: t.status })),
      courseWork: courseWork
        .slice(0, 6)
        .map((c) => ({ courseName: c.courseName, title: c.title, dueDate: c.dueDate })),
      emails: emails
        .slice(0, 5)
        .map((m) => ({ from: m.from, subject: m.subject, snippet: m.snippet, unread: m.unread })),
      routines: routines.map((r) => ({
        title: r.title,
        doneToday: r.completedDates.includes(getTodayISO()),
      })),
      projects: projects.slice(0, 8).map((p) => ({
        title: p.title,
        status: p.status,
        priority: p.priority,
      })),
      financeMonth: {
        totalIncome,
        totalExpense,
        remainingBudget: totalLimit > 0 ? totalLimit - totalExpense : totalIncome - totalExpense,
        topCategories: Object.entries(catSpent).map(([cat, spent]) => ({
          category: cat,
          spent,
          limit: budgets.find((b) => b.category === cat)?.monthlyLimit,
        })),
      },
    };
  }, [events, tasks, courseWork, emails, routines, projects, transactions, budgets]);

  const handleRefreshBriefing = async () => {
    setBriefingLoading(true);
    setBriefingError(null);
    try {
      const result = await fetchDailyBriefing(getTodayISO(), geminiContext);
      setBriefing(result);
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Gagal membuat Daily Briefing.');
    } finally {
      setBriefingLoading(false);
    }
  };

  const handleSaveGeminiProposal = async (prop: TextToActionProposal) => {
    if (prop.kind === 'event') {
      await handleAddEvent({
        summary: prop.title,
        date: prop.date || getTodayISO(),
        startTime: prop.startTime || '09:00',
        endTime: prop.endTime || '10:00',
        description: prop.description,
      });
    } else if (prop.kind === 'project') {
      await handleCreateProject({
        title: prop.title,
        description: prop.description,
        priority: prop.priority || 'medium',
        dueDate: prop.date || getTodayISO(),
      });
    } else {
      await handleAddTask({
        title: prop.title,
        due: prop.date || getTodayISO(),
        notes: prop.description,
        sourceLabel: 'Gemini Text2Action',
      });
    }
  };

  const handleSaveSuggestedTasks = async (items: string[]) => {
    for (const title of items) {
      await handleAddTask({ title, due: getTodayISO(), sourceLabel: 'Gemini Breakdown' });
    }
    showToast(`${items.length} langkah ditambahkan ke Google Tasks.`);
  };

  const handleSendAssistantChat = async (
    rawMessage: string,
    modeOverride?: 'chat' | 'breakdown' | 'email_draft' | 'finance_insight',
    isRetry = false
  ) => {
    const msgText = rawMessage.trim();
    if (!msgText || chatLoading) return;

    const activeMode = modeOverride ?? chatMode;
    const baseMessages = isRetry ? chatMessages.slice(0, -1) : chatMessages;
    const historySnapshot = baseMessages.map((m) => ({ role: m.role, text: m.text }));

    if (!isRetry) {
      const userMsg: GeminiChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: msgText,
        timestamp: Date.now(),
      };
      setChatMessages((prev) => [...prev, userMsg]);
    }

    setChatLoading(true);
    setChatError(null);
    setLastFailedChat(null);

    try {
      const res = await sendAssistantChat({
        message: msgText,
        mode: activeMode,
        history: historySnapshot,
        context: geminiContext,
        emailTarget: targetEmailForDraft
          ? {
              id: targetEmailForDraft.id,
              from: targetEmailForDraft.from,
              subject: targetEmailForDraft.subject,
              snippet: targetEmailForDraft.snippet,
            }
          : undefined,
      });

      const assistantMsg: GeminiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        suggestedTasks: res.suggestedTasks,
        emailDraft: res.emailDraft,
        timestamp: Date.now(),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Gagal menghubungi Asisten Gemini.');
      setLastFailedChat({ message: msgText, mode: activeMode });
    } finally {
      setChatLoading(false);
    }
  };

  const handleRetryAssistantChat = async () => {
    if (!lastFailedChat || chatLoading) return;
    await handleSendAssistantChat(lastFailedChat.message, lastFailedChat.mode, true);
  };

  const handleClearAssistantChat = () => {
    if (chatLoading) return;
    setChatMessages([]);
    setChatError(null);
    setLastFailedChat(null);
  };

  const navItems: Array<{ id: AppSection; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'today', label: 'Today Hub', shortLabel: 'Today', icon: LayoutDashboard },
    { id: 'google', label: 'Google Workspace', shortLabel: 'Google', icon: CalendarCheck2 },
    { id: 'notes', label: 'Scratchpad & Rutinitas', shortLabel: 'Catatan', icon: NotebookPen },
    { id: 'projects', label: 'Project Board', shortLabel: 'Proyek', icon: FolderKanban },
    { id: 'finance', label: 'Keuangan IDR', shortLabel: 'Keuangan', icon: Wallet },
  ];

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col lg:flex-row">
      {/* DESKTOP LEFT SIDEBAR */}
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 border-r border-[#27272A] bg-[#09090B] z-30">
        <div className="px-5 py-4 border-b border-[#27272A] flex items-center justify-between">
          <span className="text-base font-bold tracking-tight text-[#FAFAFA] whitespace-nowrap">
            MonoDesk
          </span>
          <SyncBadge
            syncState={syncState}
            pendingCount={pendingCount}
            isAuthenticated={Boolean(user)}
            syncError={syncError}
            onRetrySync={() => void runQueueFlush()}
          />
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-full min-h-[40px] px-3 inline-flex items-center justify-center gap-2 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Aksi Cepat</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto" aria-label="Menu Utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full min-h-[40px] px-3 flex items-center gap-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#18181B] text-[#FAFAFA] border border-[#27272A]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#111113]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#27272A] space-y-2.5">
          <PWAInstallButton />

          {user ? (
            <div className="border border-[#27272A] bg-[#111113] rounded-md p-2.5 space-y-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#FAFAFA] truncate">
                  {user.displayName || 'Pengguna'}
                </p>
                <p className="text-[11px] text-[#71717A] truncate">{user.email}</p>
              </div>
              <div className="flex items-center gap-1.5">
                {isPreviewMode && (
                  <button
                    type="button"
                    onClick={handleConnectGoogle}
                    disabled={authLoading}
                    className="flex-1 py-1.5 text-[11px] font-medium border border-[#27272A] bg-[#09090B] text-[#FAFAFA] hover:bg-[#18181B] rounded cursor-pointer"
                  >
                    Aktifkan Workspace
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Keluar"
                  className="p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A] rounded cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <GoogleSignInButton
              onClick={handleSignIn}
              loading={authLoading}
              label="Masuk Google"
            />
          )}
        </div>
      </aside>

      {/* MOBILE COMPACT TOP BAR WITH HAMBURGER MENU */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] px-3 border-b border-[#27272A] bg-[#09090B]/95 backdrop-blur-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={mobileNavOpen}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center border border-[#27272A] bg-[#111113] text-[#FAFAFA] hover:bg-[#18181B] rounded-md cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="text-base font-bold tracking-tight text-[#FAFAFA] whitespace-nowrap">
            MonoDesk
          </span>
          <SyncBadge
            syncState={syncState}
            pendingCount={pendingCount}
            isAuthenticated={Boolean(user)}
            syncError={syncError}
            onRetrySync={() => void runQueueFlush()}
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setMobileGeminiOpen(true)}
            aria-label="Buka Asisten Gemini"
            className="min-h-[38px] px-2.5 inline-flex items-center gap-1.5 border border-[#27272A] bg-[#111113] text-xs font-medium text-[#FAFAFA] rounded-md cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Gemini</span>
          </button>
          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Keluar akun"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center border border-[#27272A] bg-[#111113] text-[#A1A1AA] rounded-md cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          ) : (
            <GoogleSignInButton onClick={handleSignIn} loading={authLoading} label="Masuk" compact />
          )}
        </div>
      </header>

      {/* MOBILE HAMBURGER SLIDE-OVER NAVIGATION DRAWER */}
      {mobileNavOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi MonoDesk"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-[272px] max-w-[82vw] h-full bg-[#09090B] border-r border-[#27272A] flex flex-col shadow-2xl">
            <div className="px-4 py-3.5 border-b border-[#27272A] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-base font-bold tracking-tight text-[#FAFAFA]">MonoDesk</span>
                <SyncBadge
                  syncState={syncState}
                  pendingCount={pendingCount}
                  isAuthenticated={Boolean(user)}
                  syncError={syncError}
                  onRetrySync={() => void runQueueFlush()}
                />
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Tutup menu"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setQuickAddOpen(true);
                }}
                className="w-full min-h-[42px] px-3 inline-flex items-center justify-center gap-2 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Aksi Cepat</span>
              </button>
            </div>

            <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto" aria-label="Daftar Menu">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3 flex items-center gap-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#18181B] text-[#FAFAFA] border border-[#27272A]'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#111113]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 pb-16 border-t border-[#27272A] space-y-2.5">
              <PWAInstallButton />

              {user ? (
                <div className="border border-[#27272A] bg-[#111113] rounded-md p-2.5 space-y-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#FAFAFA] truncate">
                      {user.displayName || 'Pengguna'}
                    </p>
                    <p className="text-[11px] text-[#71717A] truncate">{user.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isPreviewMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileNavOpen(false);
                          void handleConnectGoogle();
                        }}
                        disabled={authLoading}
                        className="flex-1 py-1.5 text-[11px] font-medium border border-[#27272A] bg-[#09090B] text-[#FAFAFA] hover:bg-[#18181B] rounded cursor-pointer"
                      >
                        Aktifkan Workspace
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMobileNavOpen(false);
                        void handleSignOut();
                      }}
                      aria-label="Keluar"
                      className="p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A] rounded cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <GoogleSignInButton
                  onClick={() => {
                    setMobileNavOpen(false);
                    void handleSignIn();
                  }}
                  loading={authLoading}
                  label="Masuk Google"
                />
              )}
            </div>
          </aside>
        </div>
      )}

      {/* MAIN CONTENT VIEWPORT */}
      <main
        className={`flex-1 min-w-0 lg:pl-[248px] transition-all ${
          desktopGeminiOpen ? 'lg:pr-[380px]' : ''
        }`}
      >
        {/* Desktop Top Utility Bar for Gemini Drawer Toggle */}
        <div className="hidden lg:flex items-center justify-between px-8 py-3 border-b border-[#27272A] bg-[#09090B]">
          <span className="text-xs text-[#71717A]">
            {user
              ? `Tersinkron ke akun ${user.email}`
              : 'Preview Mode · Masuk dengan Google untuk sinkronisasi lintas perangkat'}
          </span>
          <div className="flex items-center gap-2">
            {pendingCount > 0 && isOnline && user && (
              <button
                type="button"
                onClick={() => void runQueueFlush()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-[#27272A] rounded-md text-[#FAFAFA] cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sinkronkan ({pendingCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDesktopGeminiOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#27272A] bg-[#111113] hover:bg-[#18181B] rounded-md text-[#FAFAFA] cursor-pointer"
            >
              {desktopGeminiOpen ? (
                <>
                  <PanelRightClose className="w-3.5 h-3.5" />
                  <span>Tutup Gemini</span>
                </>
              ) : (
                <>
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  <span>Asisten Gemini</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-12">
          {section === 'today' && (
            <TodayHubView
              events={events}
              tasks={tasks}
              isPreviewMode={isPreviewMode}
              loadingGoogle={loadingGoogle}
              briefing={briefing}
              briefingLoading={briefingLoading}
              briefingError={briefingError}
              onRefreshBriefing={() => void handleRefreshBriefing()}
              onQuickAddTask={(title) => handleAddTask({ title, due: getTodayISO() })}
              onQuickAddEvent={(summary, startTime, endTime) =>
                handleAddEvent({ summary, date: getTodayISO(), startTime, endTime })
              }
              onToggleTask={handleToggleTask}
              onRequestDeleteTask={handleRequestDeleteTask}
              onRequestEditEvent={setEditingEvent}
              onRequestDeleteEvent={handleRequestDeleteEvent}
              onConnectGoogle={handleConnectGoogle}
            />
          )}

          {section === 'google' && (
            <WorkspaceGoogleView
              activeTab={googleTab}
              onTabChange={setGoogleTab}
              isPreviewMode={isPreviewMode}
              loading={loadingGoogle}
              warnings={googleWarnings}
              events={events}
              tasks={tasks}
              courses={courses}
              announcements={announcements}
              courseWork={courseWork}
              emails={emails}
              onRefresh={() => void loadGoogleData(getAccessToken())}
              onConnectGoogle={handleConnectGoogle}
              onAddEvent={handleAddEvent}
              onRequestEditEvent={setEditingEvent}
              onRequestDeleteEvent={handleRequestDeleteEvent}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onRequestDeleteTask={handleRequestDeleteTask}
              onConvertCourseWorkToTask={handleConvertCourseWorkToTask}
              onRequestSaveGmailDraft={handleRequestSaveGmailDraft}
              onAskGeminiEmailDraft={(msg) => {
                setTargetEmailForDraft(msg);
                setDesktopGeminiOpen(true);
                setMobileGeminiOpen(true);
              }}
            />
          )}

          {section === 'notes' && (
            <ScratchpadRoutinesView
              notes={notes}
              routines={routines}
              onCreateNote={handleCreateNote}
              onUpdateNote={handleUpdateNote}
              onRequestDeleteNote={handleDeleteNote}
              onCreateRoutine={handleCreateRoutine}
              onToggleRoutineToday={handleToggleRoutineToday}
              onRequestDeleteRoutine={handleDeleteRoutine}
            />
          )}

          {section === 'projects' && (
            <ProjectBoardView
              projects={projects}
              onCreateProject={handleCreateProject}
              onMoveProjectStatus={handleMoveProjectStatus}
              onRequestDeleteProject={handleDeleteProject}
            />
          )}

          {section === 'finance' && (
            <FinanceTrackerView
              transactions={transactions}
              budgets={budgets}
              onCreateTransaction={handleCreateTransaction}
              onRequestDeleteTransaction={handleDeleteTransaction}
              onUpsertCategoryBudget={handleUpsertCategoryBudget}
            />
          )}
        </div>
      </main>

      {/* DESKTOP RIGHT GEMINI DRAWER */}
      {desktopGeminiOpen && (
        <aside className="hidden lg:block lg:w-[380px] lg:fixed lg:inset-y-0 lg:right-0 border-l border-[#27272A] bg-[#09090B] z-30">
          <GeminiAssistantPanel
            context={geminiContext}
            briefing={briefing}
            briefingLoading={briefingLoading}
            briefingError={briefingError}
            onRefreshBriefing={() => void handleRefreshBriefing()}
            onSaveProposal={handleSaveGeminiProposal}
            onSaveSuggestedTasks={handleSaveSuggestedTasks}
            onRequestSaveEmailDraft={handleRequestSaveGmailDraft}
            targetEmailForDraft={targetEmailForDraft}
            onClearTargetEmail={() => setTargetEmailForDraft(null)}
            chatMessages={chatMessages}
            chatMode={chatMode}
            onChatModeChange={setChatMode}
            chatLoading={chatLoading}
            chatError={chatError}
            canRetryChat={Boolean(lastFailedChat)}
            onSendChat={handleSendAssistantChat}
            onRetryChat={handleRetryAssistantChat}
            onClearChat={handleClearAssistantChat}
          />
        </aside>
      )}

      {/* MOBILE GEMINI SHEET (KEPT CLEAR OF BOTTOM-RIGHT HOSTING WATERMARK) */}
      {mobileGeminiOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/75 flex flex-col justify-end p-2 pb-16">
          <div className="h-[80dvh] w-full bg-[#09090B] border border-[#27272A] rounded-xl overflow-hidden flex flex-col shadow-2xl">
            <GeminiAssistantPanel
              context={geminiContext}
              briefing={briefing}
              briefingLoading={briefingLoading}
              briefingError={briefingError}
              onRefreshBriefing={() => void handleRefreshBriefing()}
              onSaveProposal={handleSaveGeminiProposal}
              onSaveSuggestedTasks={handleSaveSuggestedTasks}
              onRequestSaveEmailDraft={handleRequestSaveGmailDraft}
              targetEmailForDraft={targetEmailForDraft}
              onClearTargetEmail={() => setTargetEmailForDraft(null)}
              chatMessages={chatMessages}
              chatMode={chatMode}
              onChatModeChange={setChatMode}
              chatLoading={chatLoading}
              chatError={chatError}
              canRetryChat={Boolean(lastFailedChat)}
              onSendChat={handleSendAssistantChat}
              onRetryChat={handleRetryAssistantChat}
              onClearChat={handleClearAssistantChat}
              onCloseMobile={() => setMobileGeminiOpen(false)}
            />
          </div>
        </div>
      )}

      {/* MOBILE ONE-HANDED QUICK ACTION (+) BUTTON (RAISED CLEAR OF BOTTOM-RIGHT WATERMARK) */}
      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        aria-label="Aksi Cepat"
        className="lg:hidden fixed right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+4.25rem)] z-40 h-12 w-12 rounded-full bg-[#FAFAFA] text-[#09090B] border border-[#27272A] shadow-xl flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
      >
        <Plus className="w-5 h-5" />
      </button>

      {/* QUICK ADD MODAL */}
      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onAddTask={(data) => handleAddTask(data)}
        onAddEvent={(data) => handleAddEvent(data)}
        onAddNote={async ({ title, content }) => {
          await handleCreateNote(title, content);
        }}
        onAddProject={handleCreateProject}
        onAddTransaction={handleCreateTransaction}
      />

      {/* EDIT CALENDAR EVENT MODAL */}
      <EditEventModal
        event={editingEvent}
        onClose={() => setEditingEvent(null)}
        onProceedToConfirm={({ event, summary, date, startTime, endTime, description }) => {
          setEditingEvent(null);
          setConfirmState({
            title: 'Simpan Perubahan Event Calendar?',
            description: `Event "${event.summary}" akan diperbarui menjadi "${summary}" pada ${date} (${startTime}–${endTime}).`,
            confirmLabel: 'Simpan Perubahan',
            onConfirm: async () => {
              const token = getAccessToken();
              if (token && !isPreviewMode) {
                const updated = await updateLiveCalendarEvent(token, event.id, {
                  summary,
                  date,
                  startTime,
                  endTime,
                  description,
                });
                setEvents((prev) => prev.map((e) => (e.id === event.id ? updated : e)));
              } else {
                setEvents((prev) =>
                  prev.map((e) =>
                    e.id === event.id
                      ? {
                          ...e,
                          summary,
                          description,
                          start: `${date}T${startTime}:00`,
                          end: `${date}T${endTime}:00`,
                        }
                      : e
                  )
                );
              }
              showToast('Jadwal Calendar diperbarui.');
            },
          });
        }}
      />

      {/* GLOBAL CONFIRMATION MODAL */}
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        loading={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmState(null);
        }}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.onConfirm();
            setConfirmState(null);
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Gagal menjalankan aksi.');
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      {/* TOAST FEEDBACK */}
      {toast && (
        <div
          role="status"
          className="fixed top-16 lg:top-auto lg:bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[min(92vw,32rem)] px-4 py-2.5 bg-[#18181B] border border-[#27272A] text-[#FAFAFA] text-xs rounded-md shadow-lg text-center leading-relaxed"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
