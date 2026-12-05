import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  parseTextToActions,
  WorkspaceContextSummary,
} from '../services/geminiClient';
import {
  GeminiChatMessage,
  GeminiDailyBriefing,
  GmailMessageSummary,
  TextToActionProposal,
} from '../types/workspace';
import { getTodayISO } from '../utils/formatters';

type AssistantTab = 'briefing' | 'text2action' | 'chat';
type ChatMode = 'chat' | 'breakdown' | 'email_draft' | 'finance_insight';

interface GeminiAssistantPanelProps {
  isAuthenticated: boolean;
  aiConsentAccepted: boolean;
  onAcceptAiConsent: () => void;
  onSignIn: () => void;
  context: WorkspaceContextSummary;
  briefing: GeminiDailyBriefing | null;
  briefingLoading: boolean;
  briefingError: string | null;
  onRefreshBriefing: () => void;
  onSaveProposal: (proposal: TextToActionProposal) => Promise<void>;
  onSaveSuggestedTasks: (tasks: string[]) => Promise<void>;
  onRequestSaveEmailDraft: (draft: { to: string; subject: string; body: string; threadId?: string }) => void;
  targetEmailForDraft: GmailMessageSummary | null;
  onClearTargetEmail: () => void;
  chatMessages: GeminiChatMessage[];
  chatMode: ChatMode;
  onChatModeChange: (mode: ChatMode) => void;
  chatLoading: boolean;
  chatError: string | null;
  canRetryChat: boolean;
  onSendChat: (message: string, modeOverride?: ChatMode) => Promise<void>;
  onRetryChat: () => Promise<void>;
  onClearChat: () => void;
  onCloseMobile?: () => void;
}

export const GeminiAssistantPanel: React.FC<GeminiAssistantPanelProps> = ({
  isAuthenticated,
  aiConsentAccepted,
  onAcceptAiConsent,
  onSignIn,
  context,
  briefing,
  briefingLoading,
  briefingError,
  onRefreshBriefing,
  onSaveProposal,
  onSaveSuggestedTasks,
  onRequestSaveEmailDraft,
  targetEmailForDraft,
  onClearTargetEmail,
  chatMessages,
  chatMode,
  onChatModeChange,
  chatLoading,
  chatError,
  canRetryChat,
  onSendChat,
  onRetryChat,
  onClearChat,
  onCloseMobile,
}) => {
  const [tab, setTab] = useState<AssistantTab>('briefing');

  // Text-to-Action states
  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseSummary, setParseSummary] = useState('');
  const [proposals, setProposals] = useState<TextToActionProposal[]>([]);
  const [savedIndices, setSavedIndices] = useState<number[]>([]);

  // Chat UI states (message list & request lifecycle are lifted to App)
  const [chatInput, setChatInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (tab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, chatLoading, chatError, tab]);

  useEffect(() => {
    if (targetEmailForDraft) {
      setTab('chat');
      onChatModeChange('email_draft');
      setChatInput(`Buatkan draf balasan email yang sopan dan ringkas untuk "${targetEmailForDraft.subject}".`);
    }
  }, [targetEmailForDraft, onChatModeChange]);

  const handleParseText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim() || parsing) return;
    setParsing(true);
    setParseError(null);
    setSavedIndices([]);
    try {
      const res = await parseTextToActions(rawText, getTodayISO());
      setParseSummary(res.summary || '');
      setProposals(res.actions || []);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal memproses teks.');
    } finally {
      setParsing(false);
    }
  };

  const handleSaveOneProposal = async (idx: number, prop: TextToActionProposal) => {
    await onSaveProposal(prop);
    setSavedIndices((prev) => [...prev, idx]);
  };

  const submitChatForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;
    setChatInput('');
    await onSendChat(text, chatMode);
  };

  const triggerQuickPrompt = async (prompt: string, mode: ChatMode) => {
    if (chatLoading) return;
    onChatModeChange(mode);
    await onSendChat(prompt, mode);
  };

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-transparent text-[#FAFAFA]">
      {/* Panel Header */}
      <div className="px-4 py-3.5 border-b glass-divider flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-sky-400/12 border border-sky-400/25 flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
          </span>
          <span className="text-sm font-semibold">Asisten Gemini</span>
        </div>
        <div className="flex items-center gap-1.5">
          {tab === 'chat' && chatMessages.length > 0 && !chatLoading && (
            <button
              type="button"
              onClick={onClearChat}
              title="Bersihkan percakapan"
              aria-label="Bersihkan percakapan"
              className="min-h-[32px] px-2 inline-flex items-center gap-1 text-[11px] text-[#A1A1AA] hover:text-[#FAFAFA] glass-input rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup Asisten Gemini"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="grid grid-cols-3 gap-1 p-1 glass-input rounded-lg">
          {(
            [
              ['briefing', 'Briefing'],
              ['text2action', 'Text2Action'],
              ['chat', 'Chat & Draft'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`min-h-[34px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === key ? 'bg-[#FAFAFA] text-[#090A0F]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Panel Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-4">
        {!isAuthenticated ? (
          <div className="glass-surface rounded-xl p-5 text-center space-y-3">
            <p className="text-xs font-medium text-[#FAFAFA]">Masuk Google</p>
            <p className="text-xs text-[#A1A1AA]">
              Masuk untuk mengaktifkan Asisten Gemini.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg cursor-pointer"
            >
              Masuk Google
            </button>
          </div>
        ) : !aiConsentAccepted ? (
          <div className="glass-surface rounded-xl p-5 space-y-3">
            <p className="text-xs font-semibold text-[#FAFAFA]">Aktifkan Asisten Gemini</p>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Ringkasan jadwal, tugas, catatan, email, dan anggaran dikirim ke Gemini API untuk memproses permintaan Anda.
            </p>
            <button
              type="button"
              onClick={onAcceptAiConsent}
              className="w-full py-2 px-3 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg cursor-pointer"
            >
              Setuju & Aktifkan
            </button>
          </div>
        ) : (
          <>
        {/* 1. DAILY BRIEFING */}
        {tab === 'briefing' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#A1A1AA] tabular-nums">
                {context.events.length} jadwal · {context.tasks.length} task · {context.courseWork.length} kelas
              </p>
              <button
                type="button"
                onClick={onRefreshBriefing}
                disabled={briefingLoading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium glass-input hover:bg-white/[0.08] rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${briefingLoading ? 'animate-spin' : ''}`} />
                <span>{briefingLoading ? 'Proses...' : 'Segarkan'}</span>
              </button>
            </div>

            {briefingError && (
              <div className="border border-red-900/50 bg-red-950/20 rounded-md p-3 text-xs text-red-400">
                {briefingError}
              </div>
            )}

            {briefing ? (
              <div className="glass-surface rounded-xl p-4 space-y-4">
                <div>
                  <p className="text-[11px] font-mono text-[#71717A] mb-1">Fokus Utama</p>
                  <p className="text-sm font-medium text-[#FAFAFA] leading-snug">
                    {briefing.focusHeadline}
                  </p>
                </div>
                <div className="pt-3 border-t glass-divider space-y-2">
                  <p className="text-[11px] font-mono text-[#71717A]">Prioritas Hari Ini</p>
                  <ul className="space-y-2 text-xs text-[#E4E4E7]">
                    {briefing.topPriorities.map((p, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono text-[#71717A] tabular-nums">0{i + 1}.</span>
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="pt-3 border-t glass-divider space-y-2 text-xs text-[#A1A1AA]">
                  <p>
                    <strong className="text-[#FAFAFA]">Jadwal:</strong> {briefing.scheduleAdvisory}
                  </p>
                  <p>
                    <strong className="text-[#FAFAFA]">Keuangan:</strong> {briefing.financePulse}
                  </p>
                  <p>
                    <strong className="text-[#FAFAFA]">Quick Win:</strong> {briefing.quickWin}
                  </p>
                </div>
              </div>
            ) : (
              <div className="glass-surface rounded-xl p-5 text-center space-y-3">
                <p className="text-xs text-[#A1A1AA]">
                  Ringkas jadwal, tugas, email, dan anggaran hari ini.
                </p>
                <button
                  type="button"
                  onClick={onRefreshBriefing}
                  disabled={briefingLoading}
                  className="px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg cursor-pointer"
                >
                  Buat Briefing
                </button>
              </div>
            )}
          </div>
        )}

        {/* 2. TEXT-TO-ACTION */}
        {tab === 'text2action' && (
          <div className="space-y-4">
            <form onSubmit={handleParseText} className="space-y-2.5">
              <textarea
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Tempel teks untuk diubah jadi jadwal, tugas, atau proyek..."
                className="w-full p-3 glass-input rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#52525B]"
              />
              <button
                type="submit"
                disabled={parsing || !rawText.trim()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{parsing ? 'Memproses...' : 'Ekstrak Aksi'}</span>
              </button>
            </form>

            {parseError && (
              <div className="border border-red-900/50 bg-red-950/20 rounded-lg p-3 text-xs text-red-400">
                {parseError}
              </div>
            )}

            {parseSummary && (
              <p className="text-xs text-[#A1A1AA] border-l border-white/25 pl-2.5">
                {parseSummary}
              </p>
            )}

            <div className="space-y-2.5">
              {proposals.map((prop, idx) => {
                const isSaved = savedIndices.includes(idx);
                const kindLabel =
                  prop.kind === 'event' ? 'Calendar Event' : prop.kind === 'project' ? 'Project Board' : 'Google Task';
                return (
                  <div
                    key={idx}
                    className="glass-surface rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#A1A1AA]">
                      <span>{kindLabel}</span>
                      <span className="tabular-nums">
                        {prop.date}
                        {prop.startTime ? ` · ${prop.startTime}` : ''}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#FAFAFA]">{prop.title}</p>
                    {prop.description && (
                      <p className="text-xs text-[#71717A]">{prop.description}</p>
                    )}
                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => handleSaveOneProposal(idx, prop)}
                      className={`w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        isSaved
                          ? 'glass-input text-emerald-400 cursor-default'
                          : 'bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7]'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Tersimpan</span>
                        </>
                      ) : (
                        <span>Simpan ke {kindLabel}</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. SMART CHAT & DRAFTS */}
        {tab === 'chat' && (
          <div className="space-y-3">
            {targetEmailForDraft && (
              <div className="glass-subcard rounded-lg p-2.5 flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="text-[#71717A]">Sasaran Draft Gmail:</p>
                  <p className="text-[#FAFAFA] font-medium truncate">{targetEmailForDraft.subject}</p>
                </div>
                <button
                  type="button"
                  onClick={onClearTargetEmail}
                  className="text-[#71717A] hover:text-[#FAFAFA] p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Quick Capability Chips & Active Mode */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={chatLoading}
                onClick={() =>
                  void triggerQuickPrompt(
                    'Pecah proyek prioritas tinggi saya menjadi 4 langkah tugas kecil yang konkret.',
                    'breakdown'
                  )
                }
                className="px-2.5 py-1.5 text-[11px] glass-input text-[#E4E4E7] hover:bg-white/[0.08] rounded-lg cursor-pointer disabled:opacity-50"
              >
                Pecah Tugas Besar
              </button>
              <button
                type="button"
                disabled={chatLoading}
                onClick={() =>
                  void triggerQuickPrompt(
                    'Beri evaluasi singkat pengeluaran bulan ini dan kategori yang perlu dihemat.',
                    'finance_insight'
                  )
                }
                className="px-2.5 py-1.5 text-[11px] glass-input text-[#E4E4E7] hover:bg-white/[0.08] rounded-lg cursor-pointer disabled:opacity-50"
              >
                Insight Pengeluaran
              </button>
              <button
                type="button"
                disabled={chatLoading}
                onClick={() => {
                  onChatModeChange('email_draft');
                  setChatInput('Susun draf balasan singkat untuk email terbaru yang belum dibaca.');
                }}
                className="px-2.5 py-1.5 text-[11px] glass-input text-[#E4E4E7] hover:bg-white/[0.08] rounded-lg cursor-pointer disabled:opacity-50"
              >
                Draft Balasan Gmail
              </button>
            </div>

            <div className="space-y-3">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-[#71717A] py-4">
                  Tanyakan jadwal, proyek, draf email, atau keuangan.
                </p>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-3 text-xs leading-relaxed space-y-2.5 ${
                      msg.role === 'user'
                        ? 'glass-subcard text-[#FAFAFA] ml-6'
                        : 'glass-surface text-[#E4E4E7] mr-2'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {msg.suggestedTasks && msg.suggestedTasks.length > 0 && (
                      <div className="pt-2 border-t glass-divider space-y-1.5">
                        <p className="text-[11px] font-mono text-[#A1A1AA]">Langkah yang disarankan:</p>
                        <ul className="space-y-1 text-[#FAFAFA]">
                          {msg.suggestedTasks.map((st, i) => (
                            <li key={i}>• {st}</li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          onClick={() => onSaveSuggestedTasks(msg.suggestedTasks || [])}
                          className="mt-1 px-2.5 py-1 text-[11px] font-medium bg-[#FAFAFA] text-[#090A0F] rounded-md cursor-pointer"
                        >
                          Tambahkan Semua ke Tasks
                        </button>
                      </div>
                    )}

                    {msg.emailDraft?.hasDraft && (
                      <div className="pt-2 border-t glass-divider space-y-2">
                        <div className="text-[11px] text-[#A1A1AA]">
                          <p>Kepada: {msg.emailDraft.to}</p>
                          <p>Subjek: {msg.emailDraft.subject}</p>
                        </div>
                        <p className="p-2 glass-input rounded-lg text-[11px] text-[#FAFAFA] whitespace-pre-wrap">
                          {msg.emailDraft.body}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => copyText(msg.id, msg.emailDraft!.body)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] glass-input rounded-md text-[#E4E4E7] cursor-pointer"
                          >
                            {copiedId === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedId === msg.id ? 'Tersalin' : 'Salin'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onRequestSaveEmailDraft({
                                to: msg.emailDraft!.to,
                                subject: msg.emailDraft!.subject,
                                body: msg.emailDraft!.body,
                                threadId: targetEmailForDraft?.threadId,
                              })
                            }
                            className="px-2.5 py-1 text-[11px] font-medium bg-[#FAFAFA] text-[#090A0F] rounded-md cursor-pointer"
                          >
                            Simpan Draft Gmail
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="glass-surface rounded-xl p-3 text-xs text-[#A1A1AA] animate-pulse">
                  Gemini sedang menyusun jawaban...
                </div>
              )}

              {chatError && (
                <div className="border border-red-900/50 bg-red-950/20 rounded-lg p-3 text-xs text-red-400 space-y-2">
                  <p>{chatError}</p>
                  {canRetryChat && (
                    <button
                      type="button"
                      disabled={chatLoading}
                      onClick={() => void onRetryChat()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium border border-red-800/60 bg-red-950/40 text-red-200 hover:bg-red-900/40 rounded-md cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Coba Lagi</span>
                    </button>
                  )}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* Chat Input Footer (shown when in chat tab) */}
      {isAuthenticated && aiConsentAccepted && tab === 'chat' && (
        <form
          onSubmit={(e) => void submitChatForm(e)}
          className="p-3 border-t glass-divider flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Tanya asisten atau minta draf..."
            className="flex-1 min-h-[40px] px-3 glass-input rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <button
            type="submit"
            disabled={chatLoading || !chatInput.trim()}
            aria-label="Kirim pesan"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}
    </div>
  );
};
