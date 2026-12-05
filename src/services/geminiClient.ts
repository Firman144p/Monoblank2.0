import { getFirebaseIdToken } from '../lib/firebase';
import { GeminiDailyBriefing, TextToActionProposal } from '../types/workspace';

export interface WorkspaceContextSummary {
  todayDate: string;
  events: Array<{ summary: string; start: string; end: string }>;
  tasks: Array<{ title: string; due?: string; status: string }>;
  courseWork: Array<{ courseName: string; title: string; dueDate?: string }>;
  emails: Array<{ from: string; subject: string; snippet: string; unread: boolean }>;
  routines: Array<{ title: string; doneToday: boolean }>;
  projects: Array<{ title: string; status: string; priority: string }>;
  financeMonth: {
    totalIncome: number;
    totalExpense: number;
    remainingBudget: number;
    topCategories: Array<{ category: string; spent: number; limit?: number }>;
  };
}

const REQUEST_TIMEOUT_MS = 28000;

async function postGeminiJson<T>(
  url: string,
  body: unknown,
  fallbackError: string
): Promise<T> {
  const idToken = await getFirebaseIdToken();
  if (!idToken) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu untuk menggunakan Asisten Gemini.');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      cache: 'no-store',
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      throw new Error(
        res.ok
          ? 'Respons server tidak valid (bukan JSON).'
          : `${fallbackError} (HTTP ${res.status})`
      );
    }

    if (!res.ok) {
      throw new Error(
        typeof data.error === 'string' && data.error.trim()
          ? data.error
          : `${fallbackError} (HTTP ${res.status})`
      );
    }

    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Permintaan ke Asisten Gemini timeout. Silakan coba kirim ulang.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchDailyBriefing(
  todayDate: string,
  context: WorkspaceContextSummary
): Promise<GeminiDailyBriefing> {
  const data = await postGeminiJson<GeminiDailyBriefing>(
    '/api/gemini/briefing',
    { todayDate, context },
    'Gagal membuat Daily Briefing.'
  );
  return {
    focusHeadline: typeof data.focusHeadline === 'string' ? data.focusHeadline : '',
    topPriorities: Array.isArray(data.topPriorities) ? data.topPriorities : [],
    scheduleAdvisory: typeof data.scheduleAdvisory === 'string' ? data.scheduleAdvisory : '',
    financePulse: typeof data.financePulse === 'string' ? data.financePulse : '',
    quickWin: typeof data.quickWin === 'string' ? data.quickWin : '',
    generatedAt: Date.now(),
  };
}

export async function parseTextToActions(
  rawText: string,
  todayDate: string
): Promise<{ summary: string; actions: TextToActionProposal[] }> {
  const data = await postGeminiJson<{ summary: string; actions: TextToActionProposal[] }>(
    '/api/gemini/text-to-action',
    { rawText, todayDate },
    'Gagal memproses Text-to-Action.'
  );
  return {
    summary: typeof data.summary === 'string' ? data.summary : '',
    actions: Array.isArray(data.actions) ? data.actions : [],
  };
}

export async function sendAssistantChat(params: {
  message: string;
  mode: 'chat' | 'breakdown' | 'email_draft' | 'finance_insight';
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  context: WorkspaceContextSummary;
  emailTarget?: { id: string; from: string; subject: string; snippet: string };
}): Promise<{
  reply: string;
  suggestedTasks: string[];
  emailDraft: { hasDraft: boolean; to: string; subject: string; body: string };
}> {
  const data = await postGeminiJson<{
    reply?: unknown;
    suggestedTasks?: unknown;
    emailDraft?: { hasDraft?: unknown; to?: unknown; subject?: unknown; body?: unknown };
  }>('/api/gemini/chat', params, 'Gagal menghubungi Asisten Gemini.');

  const reply =
    typeof data.reply === 'string' && data.reply.trim()
      ? data.reply.trim()
      : 'Maaf, respons belum tersedia. Silakan coba kirim ulang.';

  const suggestedTasks = Array.isArray(data.suggestedTasks)
    ? data.suggestedTasks.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];

  const draft = data.emailDraft ?? {};
  return {
    reply,
    suggestedTasks,
    emailDraft: {
      hasDraft: Boolean(draft.hasDraft),
      to: typeof draft.to === 'string' ? draft.to : '',
      subject: typeof draft.subject === 'string' ? draft.subject : '',
      body: typeof draft.body === 'string' ? draft.body : '',
    },
  };
}
