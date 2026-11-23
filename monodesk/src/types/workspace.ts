export type AppSection = 'today' | 'google' | 'notes' | 'projects' | 'finance';
export type GoogleSubTab = 'calendar' | 'tasks' | 'classroom' | 'gmail';
export type SyncState = 'synced' | 'syncing' | 'offline';

export interface SyncFailureInfo {
  code: 'unauthorized' | 'unauthenticated' | 'timeout' | 'network' | 'validation' | 'unknown';
  label: string;
  detail: string;
  path?: string;
  timestamp: number;
}

export interface WorkspaceNote {
  id: string;
  userId: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceRoutine {
  id: string;
  userId: string;
  title: string;
  cadence: 'daily';
  completedDates: string[];
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export type ProjectStatus = 'todo' | 'in_progress' | 'done';
export type ProjectPriority = 'low' | 'medium' | 'high';

export interface WorkspaceProject {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  dueDate: string;
  createdAt: number;
  updatedAt: number;
}

export type TransactionType = 'expense' | 'income';

export interface FinanceTransaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
  updatedAt: number;
}

export interface CategoryBudget {
  id: string;
  userId: string;
  category: string;
  monthlyLimit: number;
  updatedAt: number;
}

// --- Google Workspace Entities ---
export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: string; // ISO string or YYYY-MM-DD
  end: string;
  allDay: boolean;
}

export interface GoogleTaskItem {
  id: string;
  listId: string;
  title: string;
  notes?: string;
  due?: string; // YYYY-MM-DD or ISO
  status: 'needsAction' | 'completed';
  sourceLabel?: string;
}

export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
  alternateLink?: string;
}

export interface ClassroomAnnouncement {
  id: string;
  courseId: string;
  courseName: string;
  text: string;
  updateTime: string;
}

export interface ClassroomCourseWork {
  id: string;
  courseId: string;
  courseName: string;
  title: string;
  description?: string;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:MM
  alternateLink?: string;
  convertedToTask?: boolean;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  snippet: string;
  date: string;
  unread: boolean;
  important: boolean;
}

// --- Offline Mutation Queue ---
export type QueueCollection = 'notes' | 'routines' | 'projects' | 'transactions' | 'categoryBudgets';
export type QueueAction = 'upsert' | 'delete';

export interface OfflineMutation {
  queueId: string;
  collection: QueueCollection;
  docId: string;
  action: QueueAction;
  payload?: Record<string, unknown>;
  isCreate?: boolean;
  queuedAt: number;
}

// --- Gemini Assistant Types ---
export interface GeminiDailyBriefing {
  focusHeadline: string;
  topPriorities: string[];
  scheduleAdvisory: string;
  financePulse: string;
  quickWin: string;
  generatedAt?: number;
}

export interface TextToActionProposal {
  kind: 'event' | 'task' | 'project';
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  priority: ProjectPriority;
}

export interface GeminiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedTasks?: string[];
  emailDraft?: {
    hasDraft: boolean;
    to: string;
    subject: string;
    body: string;
  };
  timestamp: number;
}
