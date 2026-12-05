import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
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
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { CommandSearchModal } from './components/CommandSearchModal';
import { ConfirmModal } from './components/ConfirmModal';
import { EditEventModal } from './components/EditEventModal';
import { GeminiAssistantPanel } from './components/GeminiAssistantPanel';
import { GeminiConsentModal } from './components/GeminiConsentModal';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { LegalPrivacyModal, LegalTab } from './components/LegalPrivacyModal';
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
  deleteCurrentFirebaseUser,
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
  clearUserLocalStorage,
  deleteAllUserFirestoreData,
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
  formatIndonesianDate,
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

const MonoDeskMark: React.FC = () => (
  <span
    aria-hidden="true"
    className="w-6 h-6 rounded-[7px] bg-white/[0.08] backdrop-blur-md border border-white/[0.16] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),0_4px_12px_-2px_rgba(0,0,0,0.6)] flex items-center justify-center shrink-0"
  >
    <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none">
      <rect x="2" y="2.5" width="5" height="11" rx="1.2" fill="#FAFAFA" />
      <rect x="9" y="2.5" width="5" height="5" rx="1.2" fill="#FAFAFA" />
      <rect x="9" y="9" width="5" height="4.5" rx="1.2" fill="rgba(255,255,255,0.35)" />
    </svg>
  </span>
);

export default function App() {
  const isOnline = useOnlineStatus();

  // Navigation & Responsive Panels
  const [section, setSection] = useState<AppSection>('today');
  const [googleTab, setGoogleTab] = useState<GoogleSubTab>('calendar');
  const [desktopGeminiOpen, setDesktopGeminiOpen] = useState(true);
  const [mobileGeminiOpen, setMobileGeminiOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const [aiConsentAccepted, setAiConsentAccepted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('monodesk_ai_consent_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [pendingConsentAction, setPendingConsentAction] = useState<(() => void) | null>(null);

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

  const handleAcceptAiConsent = useCallback(() => {
    setAiConsentAccepted(true);
    try {
      localStorage.setItem('monodesk_ai_consent_v1', 'true');
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const requestGeminiConsent = useCallback(
    (action: () => void) => {
      if (aiConsentAccepted) {
        action();
      } else {
        setPendingConsentAction(() => action);
      }
    },
    [aiConsentAccepted]
  );

  // Global Cmd+K / Ctrl+K shortcut for Command Search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const openLegalModal = useCallback((tab: LegalTab) => {
    setLegalTab(tab);
    setLegalOpen(true);
  }, []);

  const handleExportWorkspaceData = useCallback(() => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      service: 'MonoDesk',
      account: user
        ? { uid: user.uid, displayName: user.displayName || '', email: user.email || '' }
        : { mode: 'preview' },
      notes,
      routines,
      projects,
      transactions,
      categoryBudgets: budgets,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `monodesk-export-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Data ruang kerja berhasil diekspor ke JSON.');
  }, [user, notes, routines, projects, transactions, budgets, showToast]);

  const handleSignOut = async () => {
    const previousUid = user?.uid;
    await signOutUser();
    const preview = getInitialPreviewWorkspaceData();
    setEvents(preview.events);
    setTasks(preview.tasks);
    setCourses(preview.courses);
    setAnnouncements(preview.announcements);
    setCourseWork(preview.courseWork);
    setEmails(preview.emails);
    setBriefing(null);
    setBriefingError(null);
    setChatMessages([]);
    setChatError(null);
    setLastFailedChat(null);
    setTargetEmailForDraft(null);
    setSyncError(null);
    setIsPreviewMode(true);
    if (previousUid) {
      clearUserLocalStorage(previousUid);
    }
    showToast('Keluar dari akun dan membersihkan sesi AI lokal.');
  };

  const handleDeleteAccountAndData = async () => {
    if (!user) return;
    const uid = user.uid;
    await deleteAllUserFirestoreData(uid);
    await deleteCurrentFirebaseUser();
    const preview = getInitialPreviewWorkspaceData();
    setEvents(preview.events);
    setTasks(preview.tasks);
    setCourses(preview.courses);
    setAnnouncements(preview.announcements);
    setCourseWork(preview.courseWork);
    setEmails(preview.emails);
    setBriefing(null);
    setBriefingError(null);
    setChatMessages([]);
    setChatError(null);
    setLastFailedChat(null);
    setTargetEmailForDraft(null);
    setSyncError(null);
    setIsPreviewMode(true);
    showToast('Akun dan seluruh data Anda telah dihapus permanen.');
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

  const activeNavItem = navItems.find((item) => item.id === section) ?? navItems[0];
  const todayLabel = formatIndonesianDate(getTodayISO());

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#06070B] text-[#FAFAFA] flex flex-col lg:flex-row relative">
      {/* Ambient Spatial Light Field for Glass Refraction & Depth */}
      <div aria-hidden="true" className="glass-backdrop">
        <div className="glass-backdrop-orb-a" />
        <div className="glass-backdrop-orb-b" />
        <div className="glass-backdrop-orb-c" />
      </div>
      {/* Subtle CSS micro-noise texture overlay */}
      <div aria-hidden="true" className="obsidian-noise" />

      {/* DESKTOP LEFT SIDEBAR */}
      <aside className="hidden lg:flex lg:w-[240px] lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 glass-nav border-r z-30">
        <div className="h-14 px-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <MonoDeskMark />
            <span className="text-sm font-semibold tracking-tight text-[#FAFAFA] whitespace-nowrap">
              MonoDesk
            </span>
          </div>
          <SyncBadge
            syncState={syncState}
            pendingCount={pendingCount}
            isAuthenticated={Boolean(user)}
            syncError={syncError}
            onRetrySync={() => void runQueueFlush()}
          />
        </div>

        <div className="p-3.5">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-full min-h-[38px] px-3 inline-flex items-center justify-center gap-2 text-xs btn-primary active:scale-[0.98] rounded-lg cursor-pointer"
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
                className={`relative w-full min-h-[38px] px-3 flex items-center gap-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-[#FAFAFA]'
                    : 'text-[#8E8E93] hover:text-[#FAFAFA] hover:bg-white/[0.04]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg glass-pill-active pointer-events-none"
                    aria-hidden="true"
                  />
                )}
                <Icon className={`relative z-10 w-4 h-4 shrink-0 transition-colors ${active ? 'text-[#FAFAFA]' : 'text-[#8E8E93]'}`} />
                <span className="relative z-10 truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t glass-divider space-y-3">
          <PWAInstallButton />

          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#FAFAFA] truncate">
                  {user.displayName || 'Firman Pratama'}
                </p>
                <p className="text-[11px] text-[#8E8E93] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Keluar"
                className="p-1.5 text-[#8E8E93] hover:text-[#FAFAFA] btn-ghost rounded-lg cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="px-3 py-2 bento-card-nested rounded-lg">
                <p className="text-xs font-medium text-[#FAFAFA] truncate">Firman Pratama</p>
                <p className="text-[11px] text-[#8E8E93] truncate">Mode Lokal</p>
              </div>
              <GoogleSignInButton
                onClick={handleSignIn}
                loading={authLoading}
                label="Masuk Google"
              />
            </div>
          )}

          <div className="pt-1 flex items-center justify-between gap-2 text-[11px] text-[#52525B]">
            <button
              type="button"
              onClick={() => openLegalModal('privacy')}
              className="hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Privasi
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => openLegalModal('terms')}
              className="hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              Ketentuan
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => openLegalModal('data')}
              className="inline-flex items-center gap-1 hover:text-[#FAFAFA] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3 h-3" />
              <span>Data</span>
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE COMPACT TOP BAR WITH HAMBURGER MENU */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-3.5 glass-topbar border-b flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={mobileNavOpen}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center btn-ghost rounded-lg cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
          <MonoDeskMark />
          <span className="text-sm font-semibold tracking-tight text-[#FAFAFA] whitespace-nowrap">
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
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Cari"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center btn-ghost text-[#8E8E93] hover:text-[#FAFAFA] rounded-full cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setMobileGeminiOpen(true)}
            aria-label="Buka Asisten Gemini"
            className="min-h-[36px] px-3 inline-flex items-center gap-1.5 btn-ghost text-xs font-medium rounded-lg cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FAFAFA]" />
            <span>Gemini</span>
          </button>
        </div>
      </header>

      {/* MOBILE HAMBURGER SLIDE-OVER NAVIGATION DRAWER */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 flex"
            role="dialog"
            aria-modal="true"
            aria-label="Menu Navigasi MonoDesk"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="relative z-10 w-[264px] max-w-[82vw] h-full glass-nav border-r flex flex-col"
            >
            <div className="h-14 px-4 border-b glass-divider flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MonoDeskMark />
                <span className="text-sm font-semibold tracking-tight text-[#FAFAFA]">MonoDesk</span>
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
                className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setQuickAddOpen(true);
                }}
                className="w-full min-h-[40px] px-3 inline-flex items-center justify-center gap-2 text-xs btn-primary active:scale-[0.98] rounded-lg cursor-pointer"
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
                    className={`w-full min-h-[42px] px-3 flex items-center gap-3 text-xs font-medium rounded-lg border transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'glass-pill-active'
                        : 'text-[#8E8E93] border-transparent hover:text-[#FAFAFA] hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FAFAFA]' : 'text-[#8E8E93]'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3.5 pb-16 border-t glass-divider space-y-3">
              <PWAInstallButton />

              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#FAFAFA] truncate">
                      {user.displayName || 'Firman Pratama'}
                    </p>
                    <p className="text-[11px] text-[#8E8E93] truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      void handleSignOut();
                    }}
                    aria-label="Keluar"
                    className="p-1.5 text-[#8E8E93] hover:text-[#FAFAFA] btn-ghost rounded-lg cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="px-3 py-2 bento-card-nested rounded-lg">
                    <p className="text-xs font-medium text-[#FAFAFA] truncate">Firman Pratama</p>
                    <p className="text-[11px] text-[#8E8E93] truncate">Mode Lokal</p>
                  </div>
                  <GoogleSignInButton
                    onClick={() => {
                      setMobileNavOpen(false);
                      void handleSignIn();
                    }}
                    loading={authLoading}
                    label="Masuk Google"
                  />
                </div>
              )}

              <div className="pt-1 flex items-center justify-between gap-2 text-[11px] text-[#52525B]">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    openLegalModal('privacy');
                  }}
                  className="hover:text-[#FAFAFA] transition-colors cursor-pointer"
                >
                  Privasi
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    openLegalModal('terms');
                  }}
                  className="hover:text-[#FAFAFA] transition-colors cursor-pointer"
                >
                  Ketentuan
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    openLegalModal('data');
                  }}
                  className="inline-flex items-center gap-1 hover:text-[#FAFAFA] transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3 h-3" />
                  <span>Data</span>
                </button>
              </div>
            </div>
          </motion.aside>
        </div>
        )}
      </AnimatePresence>

      {/* MAIN CONTENT VIEWPORT */}
      <main
        className={`relative z-10 flex-1 min-w-0 lg:pl-[240px] transition-all ${
          desktopGeminiOpen ? 'lg:pr-[336px]' : ''
        }`}
      >
        {/* Desktop Top Utility Bar (56px / h-14) */}
        <div className="hidden lg:flex sticky top-0 z-20 h-14 items-center justify-between gap-6 px-6 glass-topbar border-b">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-mono text-[#52525B]" aria-hidden="true">/</span>
            <span className="text-sm font-semibold tracking-tight text-[#FAFAFA] truncate">
              {activeNavItem.label}
            </span>
            <span className="text-xs text-[#52525B]" aria-hidden="true">·</span>
            <span className="text-xs font-mono tabular-nums text-[#8E8E93] whitespace-nowrap">
              {todayLabel}
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {pendingCount > 0 && isOnline && user && (
              <button
                type="button"
                onClick={() => void runQueueFlush()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-ghost rounded-lg cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span className="font-mono tabular-nums">Sinkronkan ({pendingCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="min-h-[34px] w-56 px-3.5 inline-flex items-center justify-between gap-2 text-xs glass-well hover:border-white/[0.20] rounded-full text-[#8E8E93] cursor-pointer transition-all"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-[#8E8E93]" />
                <span>Search...</span>
              </span>
              <kbd className="text-[10px] font-mono tabular-nums text-[#FAFAFA]/80 px-1.5 py-0.5 glass-chip rounded-full">
                Cmd+K
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => setDesktopGeminiOpen((v) => !v)}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium btn-ghost rounded-lg cursor-pointer whitespace-nowrap"
            >
              {desktopGeminiOpen ? (
                <>
                  <PanelRightClose className="w-3.5 h-3.5 text-[#FAFAFA]" />
                  <span>Tutup Gemini</span>
                </>
              ) : (
                <>
                  <PanelRightOpen className="w-3.5 h-3.5 text-[#FAFAFA]" />
                  <span>Asisten Gemini</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 pb-28 lg:pb-14">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 10, scale: 0.994 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.994 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {section === 'today' && (
                <TodayHubView
                  isAuthenticated={Boolean(user)}
                  onSignIn={() => void handleSignIn()}
                  events={events}
                  tasks={tasks}
                  routines={routines}
                  isPreviewMode={isPreviewMode}
                  loadingGoogle={loadingGoogle}
                  briefing={briefing}
                  briefingLoading={briefingLoading}
                  briefingError={briefingError}
                  onRefreshBriefing={() => requestGeminiConsent(() => void handleRefreshBriefing())}
                  onQuickAddTask={(title) => handleAddTask({ title, due: getTodayISO() })}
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
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* DESKTOP RIGHT GEMINI DRAWER */}
      <AnimatePresence>
        {desktopGeminiOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="hidden lg:block lg:w-[336px] lg:fixed lg:inset-y-0 lg:right-0 glass-nav border-l z-30"
          >
            <GeminiAssistantPanel
              isAuthenticated={Boolean(user)}
              aiConsentAccepted={aiConsentAccepted}
              onRequestConsent={requestGeminiConsent}
              onSignIn={() => void handleSignIn()}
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
          </motion.aside>
        )}
      </AnimatePresence>

      {/* MOBILE GEMINI SHEET (KEPT CLEAR OF BOTTOM-RIGHT HOSTING WATERMARK) */}
      <AnimatePresence>
        {mobileGeminiOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex flex-col justify-end p-2 pb-16"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="h-[80dvh] w-full glass-modal rounded-[14px] overflow-hidden flex flex-col"
            >
              <GeminiAssistantPanel
                isAuthenticated={Boolean(user)}
                aiConsentAccepted={aiConsentAccepted}
                onRequestConsent={requestGeminiConsent}
                onSignIn={() => {
                  setMobileGeminiOpen(false);
                  void handleSignIn();
                }}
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE ONE-HANDED QUICK ACTION (+) BUTTON (RAISED CLEAR OF BOTTOM-RIGHT WATERMARK) */}
      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        aria-label="Aksi Cepat"
        className="lg:hidden fixed right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+4.25rem)] z-40 h-12 w-12 rounded-full btn-primary border border-white/[0.12] shadow-2xl flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
      >
        <Plus className="w-5 h-5" />
      </button>

      {/* COMMAND SEARCH MODAL (Cmd+K) */}
      <CommandSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={(nextSection) => setSection(nextSection)}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
        events={events}
        tasks={tasks}
        notes={notes}
        projects={projects}
        transactions={transactions}
      />

      {/* SINGLE GEMINI CONSENT MODAL */}
      <GeminiConsentModal
        open={Boolean(pendingConsentAction)}
        onAccept={() => {
          handleAcceptAiConsent();
          const fn = pendingConsentAction;
          setPendingConsentAction(null);
          if (fn) fn();
        }}
        onCancel={() => setPendingConsentAction(null)}
      />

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

      {/* LEGAL, PRIVACY & ACCOUNT DATA MODAL */}
      <LegalPrivacyModal
        open={legalOpen}
        initialTab={legalTab}
        isAuthenticated={Boolean(user)}
        userEmail={user?.email}
        onClose={() => setLegalOpen(false)}
        onExportData={handleExportWorkspaceData}
        onDeleteAccountAndData={handleDeleteAccountAndData}
      />

      {/* TOAST FEEDBACK */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            role="status"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-16 lg:top-auto lg:bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[min(92vw,32rem)] px-4 py-2.5 glass-modal text-[#FAFAFA] text-xs rounded-xl text-center leading-relaxed"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
