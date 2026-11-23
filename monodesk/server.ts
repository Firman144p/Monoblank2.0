import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const PRIMARY_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';
const modelCooldownUntil = new Map<string, number>();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi di Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatusAndMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      extracted = String(parsed.error.message);
    }
  } catch {
    // Not JSON
  }

  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('TIMEOUT:')) {
    return { status: 504, message: 'Server Gemini membutuhkan waktu terlalu lama. Silakan kirim ulang pesan Anda.' };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'API key Gemini tidak valid atau ditolak. Periksa Settings > Secrets.' };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Kuota harian Gemini API (Free Tier) tercapai sementara. Tunggu beberapa saat atau gunakan API key dengan billing aktif melalui Settings > Secrets.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return { status: 503, message: 'Layanan Gemini sedang sibuk sementara. Silakan kirim ulang dalam beberapa detik.' };
  }
  return { status: 500, message: extracted || 'Terjadi kesalahan saat memanggil Gemini API.' };
}

function safeParseJson<T>(rawText: string | undefined, fallback: T): T {
  const text = (rawText ?? '').trim();
  if (!text) return fallback;
  try {
    const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`TIMEOUT:${label}`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function markCooldownIfQuotaError(model: string, msg: string): void {
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    // Cool down exhausted model for 10 minutes to avoid repeated quota errors
    modelCooldownUntil.set(model, Date.now() + 10 * 60 * 1000);
  }
}

async function generateWithFallback<T>(
  runner: (model: string, useMinimalThinking: boolean) => Promise<T>
): Promise<T> {
  const now = Date.now();
  const candidates: Array<{ model: string; minimal: boolean; timeoutMs: number }> = [
    { model: PRIMARY_MODEL, minimal: true, timeoutMs: 12000 },
    { model: FALLBACK_MODEL, minimal: false, timeoutMs: 10000 },
  ].filter((c) => (modelCooldownUntil.get(c.model) ?? 0) <= now);

  const ordered = candidates.length > 0 ? candidates : [{ model: PRIMARY_MODEL, minimal: true, timeoutMs: 12000 }];
  let lastErr: unknown;

  for (let i = 0; i < ordered.length; i++) {
    const candidate = ordered[i];
    try {
      return await withTimeout(
        runner(candidate.model, candidate.minimal),
        candidate.timeoutMs,
        candidate.model
      );
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      markCooldownIfQuotaError(candidate.model, msg);
      const isTransient =
        msg.includes('TIMEOUT:') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (!isTransient || i === ordered.length - 1) {
        throw err;
      }
    }
  }

  throw lastErr;
}

function normalizeBriefingResponse(raw: unknown, rawText?: string) {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    focusHeadline:
      typeof obj.focusHeadline === 'string' && obj.focusHeadline.trim()
        ? obj.focusHeadline.trim()
        : (rawText ?? '').trim() || 'Fokus selesaikan prioritas terpenting Anda hari ini.',
    topPriorities: Array.isArray(obj.topPriorities)
      ? obj.topPriorities.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : ['Tinjau jadwal dan daftar tugas utama hari ini.'],
    scheduleAdvisory:
      typeof obj.scheduleAdvisory === 'string' && obj.scheduleAdvisory.trim()
        ? obj.scheduleAdvisory.trim()
        : 'Sisakan jeda 10–15 menit di antara blok aktivitas.',
    financePulse:
      typeof obj.financePulse === 'string' && obj.financePulse.trim()
        ? obj.financePulse.trim()
        : 'Pantau transaksi harian agar tetap sesuai batas kategori.',
    quickWin:
      typeof obj.quickWin === 'string' && obj.quickWin.trim()
        ? obj.quickWin.trim()
        : 'Selesaikan satu tugas berdurasi di bawah 15 menit sekarang.',
  };
}

function normalizeChatResponse(raw: unknown, rawText?: string) {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const draftRaw =
    obj.emailDraft && typeof obj.emailDraft === 'object'
      ? (obj.emailDraft as Record<string, unknown>)
      : {};

  const replyCandidate =
    typeof obj.reply === 'string' && obj.reply.trim()
      ? obj.reply.trim()
      : (rawText ?? '').trim();

  return {
    reply: replyCandidate || 'Maaf, respons belum tersedia. Silakan coba kirim ulang.',
    suggestedTasks: Array.isArray(obj.suggestedTasks)
      ? obj.suggestedTasks.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : [],
    emailDraft: {
      hasDraft: Boolean(draftRaw.hasDraft),
      to: typeof draftRaw.to === 'string' ? draftRaw.to : '',
      subject: typeof draftRaw.subject === 'string' ? draftRaw.subject : '',
      body: typeof draftRaw.body === 'string' ? draftRaw.body : '',
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Ensure API responses are never cached by browsers, proxies, or service workers
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  // Return structured JSON on malformed JSON bodies
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Format payload JSON tidak valid.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'monodesk' });
  });

  // 1. Daily Briefing Endpoint
  app.post('/api/gemini/briefing', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      const { todayDate, context } = req.body ?? {};

      const response = await generateWithFallback((model, minimal) =>
        ai.models.generateContent({
          model,
          contents: `Tanggal hari ini: ${todayDate || new Date().toISOString().slice(0, 10)}.\nKonteks workspace pengguna:\n${JSON.stringify(context ?? {})}`,
          config: {
            systemInstruction:
              'Anda adalah asisten produktivitas MonoDesk berbahasa Indonesia yang ringkas, tajam, dan praktis. Buat Daily Briefing berdasarkan jadwal Calendar, Google Tasks, tugas Google Classroom, email penting Gmail, rutinitas, proyek, dan ringkasan keuangan IDR bulan ini. Hindari basa-basi berlebihan; fokus pada prioritas nyata dan tenggat terdekat.',
            thinkingConfig: { thinkingLevel: minimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                focusHeadline: {
                  type: Type.STRING,
                  description: '1 kalimat fokus utama hari ini (maksimal 18 kata).',
                },
                topPriorities: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '3-4 poin prioritas konkret hari ini beserta jam atau tenggat jika ada.',
                },
                scheduleAdvisory: {
                  type: Type.STRING,
                  description: 'Saran singkat pengaturan waktu atau jeda antar jadwal hari ini.',
                },
                financePulse: {
                  type: Type.STRING,
                  description: 'Observasi ringkas kondisi pengeluaran & sisa anggaran IDR bulan ini.',
                },
                quickWin: {
                  type: Type.STRING,
                  description: '1 langkah cepat (< 15 menit) yang bisa langsung diselesaikan sekarang.',
                },
              },
              required: ['focusHeadline', 'topPriorities', 'scheduleAdvisory', 'financePulse', 'quickWin'],
            },
          },
        })
      );

      const parsed = safeParseJson<Record<string, unknown>>(response.text, {});
      res.json(normalizeBriefingResponse(parsed, response.text));
    } catch (err) {
      const { status, message } = getErrorStatusAndMessage(err);
      console.error('[Gemini /briefing]', status, message);
      res.status(status).json({ error: message });
    }
  });

  // 2. Text-to-Action Endpoint
  app.post('/api/gemini/text-to-action', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      const { rawText, todayDate } = req.body ?? {};
      if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
        res.status(400).json({ error: 'Teks masukan tidak boleh kosong.' });
        return;
      }

      const response = await generateWithFallback((model, minimal) =>
        ai.models.generateContent({
          model,
          contents: `Tanggal acuan hari ini: ${todayDate || new Date().toISOString().slice(0, 10)}.\nUbah teks mentah berikut menjadi usulan aksi terstruktur:\n\n${rawText.slice(0, 4000)}`,
          config: {
            systemInstruction:
              'Anda adalah parser produktivitas MonoDesk. Ekstrak teks mentah/catatan tempelan berbahasa Indonesia atau Inggris menjadi daftar aksi terstruktur: "event" (jika memiliki waktu/jadwal pertemuan spesifik), "task" (jika berupa tugas/todo/tenggat singkat), atau "project" (jika berupa inisiatif/tugas besar bertahap). Gunakan format tanggal YYYY-MM-DD dan jam HH:MM (24 jam).',
            thinkingConfig: { thinkingLevel: minimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: {
                  type: Type.STRING,
                  description: 'Ringkasan singkat hasil ekstraksi (1 kalimat).',
                },
                actions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      kind: {
                        type: Type.STRING,
                        description: 'Salah satu dari: event, task, project',
                      },
                      title: {
                        type: Type.STRING,
                        description: 'Judul singkat dan jelas.',
                      },
                      description: {
                        type: Type.STRING,
                        description: 'Detail atau catatan pendukung.',
                      },
                      date: {
                        type: Type.STRING,
                        description: 'Tanggal dalam format YYYY-MM-DD.',
                      },
                      startTime: {
                        type: Type.STRING,
                        description: 'Jam mulai HH:MM untuk event, atau string kosong.',
                      },
                      endTime: {
                        type: Type.STRING,
                        description: 'Jam selesai HH:MM untuk event, atau string kosong.',
                      },
                      priority: {
                        type: Type.STRING,
                        description: 'Salah satu dari: low, medium, high',
                      },
                    },
                    required: ['kind', 'title', 'description', 'date', 'startTime', 'endTime', 'priority'],
                  },
                },
              },
              required: ['summary', 'actions'],
            },
          },
        })
      );

      const parsed = safeParseJson<{ summary?: unknown; actions?: unknown }>(response.text, {});
      res.json({
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      });
    } catch (err) {
      const { status, message } = getErrorStatusAndMessage(err);
      console.error('[Gemini /text-to-action]', status, message);
      res.status(status).json({ error: message });
    }
  });

  // 3. Smart Assistant Chat & Drafts Endpoint
  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      const { message, mode, history, context, emailTarget } = req.body ?? {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
        return;
      }

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Pengguna' : 'Asisten'}: ${h.text || ''}`)
            .join('\n')
        : '';

      const prompt = [
        `Mode aktif: ${mode || 'chat'}`,
        emailTarget ? `Email sasaran untuk dibalas:\n${JSON.stringify(emailTarget)}` : '',
        `Konteks workspace saat ini:\n${JSON.stringify(context ?? {})}`,
        historyText ? `Riwayat singkat percakapan:\n${historyText}` : '',
        `Permintaan pengguna: ${message.slice(0, 3000)}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithFallback((model, minimal) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'Anda adalah Asisten Cerdas MonoDesk berbahasa Indonesia. Gaya bahasa ringkas, profesional, langsung pada inti. Anda bisa membantu: (1) memecah tugas besar menjadi langkah kecil yang bisa disimpan sebagai Task/Project, (2) menyusun draft balasan email Gmail yang sopan dan jelas, (3) memberi insight tajam mengenai pengeluaran bulanan IDR dan kategori anggaran, serta (4) menjawab pertanyaan jadwal/tugas berdasarkan konteks workspace.',
            thinkingConfig: { thinkingLevel: minimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description: 'Jawaban utama asisten dalam bahasa Indonesia yang rapi dan mudah dipindai.',
                },
                suggestedTasks: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Daftar langkah/sub-tugas opsional jika pengguna meminta pemecahan tugas besar.',
                },
                emailDraft: {
                  type: Type.OBJECT,
                  properties: {
                    hasDraft: { type: Type.BOOLEAN },
                    to: { type: Type.STRING },
                    subject: { type: Type.STRING },
                    body: { type: Type.STRING },
                  },
                  required: ['hasDraft', 'to', 'subject', 'body'],
                  description: 'Isi draft email terstruktur jika pengguna meminta draft balasan email, atau hasDraft=false.',
                },
              },
              required: ['reply', 'suggestedTasks', 'emailDraft'],
            },
          },
        })
      );

      const parsed = safeParseJson<Record<string, unknown>>(response.text, {});
      res.json(normalizeChatResponse(parsed, response.text));
    } catch (err) {
      const { status, message } = getErrorStatusAndMessage(err);
      console.error('[Gemini /chat]', status, message);
      res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MonoDesk server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MonoDesk server:', err);
  process.exit(1);
});
