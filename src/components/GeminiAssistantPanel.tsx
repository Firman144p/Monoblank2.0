import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
  onRequestConsent: (afterAccept: () => void) => void;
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
  onRequestConsent,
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
  const [rawText, setRawText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseSummary, setParseSummary] = useState('');
  const [proposals, setProposals] = useState<TextToActionProposal[]>([]);
  const [savedIndices, setSavedIndices] = useState<number[]>([]);

  const [chatInput, setChatInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const tabPillId = useId();

  useEffect(() => {
    if (tab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, chatLoading, chatError, tab]);

  useEffect(() => {
    if (targetEmailForDraft) {
      setTab('chat');
      onChatModeChange('email_draft');
      setChatInput(`Buatkan draf balasan email ringkas untuk "${targetEmailForDraft.subject}".`);
    }
  }, [targetEmailForDraft, onChatModeChange]);

  const runWithConsent = (action: () => void) => {
    if (aiConsentAccepted) {
      action();
    } else {
      onRequestConsent(action);
    }
  };

  const executeParseText = async (textToParse: string) => {
    setParsing(true);
    setParseError(null);
    setSavedIndices([]);
    try {
      const res = await parseTextToActions(textToParse, getTodayISO());
      setParseSummary(res.summary || '');
      setProposals(res.actions || []);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal memproses teks.');
    } finally {
      setParsing(false);
    }
  };

  const handleParseText = (e: React.FormEvent) => {
    e.preventDefault();
    const textToParse = rawText.trim();
    if (!textToParse || parsing) return;
    runWithConsent(() => void executeParseText(textToParse));
  };

  const handleSaveOneProposal = async (idx: number, prop: TextToActionProposal) => {
    await onSaveProposal(prop);
    setSavedIndices((prev) => [...prev, idx]);
  };

  const submitChatForm = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;
    runWithConsent(() => {
      setChatInput('');
      void onSendChat(text, chatMode);
    });
  };

  const triggerQuickPrompt = (prompt: string, mode: ChatMode) => {
    if (chatLoading) return;
    runWithConsent(() => {
      onChatModeChange(mode);
      void onSendChat(prompt, mode);
    });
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
      <div className="h-14 px-4 border-b glass-divider flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#FAFAFA] shrink-0" />
          <span className="text-xs font-semibold tracking-tight">Asisten Gemini</span>
        </div>
        <div className="flex items-center gap-1.5">
          {tab === 'chat' && chatMessages.length > 0 && !chatLoading && (
            <button
              type="button"
              onClick={onClearChat}
              title="Bersihkan percakapan"
              aria-label="Bersihkan percakapan"
              className="min-h-[30px] px-2.5 inline-flex items-center gap-1 text-[11px] text-[#8E8E93] hover:text-[#FAFAFA] btn-ghost rounded-md cursor-pointer"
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
              className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] rounded-md cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="px-4 pt-3.5 pb-2 shrink-0">
        <div className="grid grid-cols-3 gap-1 p-1 glass-well rounded-lg">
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
              className={`relative min-h-[32px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === key
                  ? 'text-[#FAFAFA]'
                  : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              {tab === key && (
                <motion.span
                  layoutId={`gemini-tab-${tabPillId}`}
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  className="absolute inset-0 glass-pill-active rounded-md pointer-events-none"
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Panel Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-4">
        {!isAuthenticated ? (
          <div className="bento-card p-6 text-center space-y-3">
            <p className="text-xs font-medium text-[#FAFAFA]">Masuk Google</p>
            <p className="text-xs text-[#8E8E93]">
              Masuk untuk mengaktifkan Asisten Gemini.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs btn-primary rounded-lg cursor-pointer"
            >
              Masuk Google
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {/* 1. DAILY BRIEFING */}
            {tab === 'briefing' && (
              <motion.div
                key="tab-briefing"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-mono text-[#8E8E93] tabular-nums">
                    {context.events.length} jadwal · {context.tasks.length} task · {context.courseWork.length} kelas
                  </p>
                  <button
                    type="button"
                    onClick={() => runWithConsent(onRefreshBriefing)}
                    disabled={briefingLoading}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium btn-ghost rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${briefingLoading ? 'animate-spin' : ''}`} />
                    <span>{briefingLoading ? 'Proses...' : 'Segarkan'}</span>
                  </button>
                </div>

                {briefingError && (
                  <div className="bento-card-nested p-3.5 text-xs text-[#FAFAFA]">
                    {briefingError}
                  </div>
                )}

                {briefing ? (
                  <div className="bento-card p-5 space-y-4">
                    <div>
                      <p className="text-[11px] font-mono text-[#52525B] mb-1">Fokus Utama</p>
                      <p className="text-sm font-medium text-[#FAFAFA] leading-snug">
                        {briefing.focusHeadline}
                      </p>
                    </div>
                    <div className="pt-3.5 border-t glass-divider space-y-2">
                      <p className="text-[11px] font-mono text-[#52525B]">Prioritas</p>
                      <ul className="space-y-2 text-xs text-[#FAFAFA]">
                        {briefing.topPriorities.map((p, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="font-mono text-[#8E8E93] tabular-nums">0{i + 1}.</span>
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="pt-3.5 border-t glass-divider space-y-2 text-xs text-[#8E8E93]">
                      <p>
                        <strong className="text-[#FAFAFA] font-medium">Jadwal:</strong> {briefing.scheduleAdvisory}
                      </p>
                      <p>
                        <strong className="text-[#FAFAFA] font-medium">Keuangan:</strong> {briefing.financePulse}
                      </p>
                      <p>
                        <strong className="text-[#FAFAFA] font-medium">Quick Win:</strong> {briefing.quickWin}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="bento-card p-6 text-center space-y-3.5">
                    <p className="text-xs text-[#8E8E93] leading-relaxed">
                      Ringkas jadwal, tugas, email, dan anggaran hari ini.
                    </p>
                    <button
                      type="button"
                      onClick={() => runWithConsent(onRefreshBriefing)}
                      disabled={briefingLoading}
                      className="px-4 py-2 text-xs btn-primary rounded-lg cursor-pointer"
                    >
                      Buat Briefing
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {/* 2. TEXT-TO-ACTION */}
            {tab === 'text2action' && (
              <motion.div
                key="tab-text2action"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-3.5"
              >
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
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs btn-primary rounded-lg cursor-pointer disabled:opacity-45"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{parsing ? 'Memproses...' : 'Ekstrak Aksi'}</span>
                  </button>
                </form>

                {parseError && (
                  <div className="bento-card-nested p-3.5 text-xs text-[#FAFAFA]">
                    {parseError}
                  </div>
                )}

                {parseSummary && (
                  <p className="text-xs text-[#8E8E93] leading-relaxed">{parseSummary}</p>
                )}

                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {proposals.map((prop, idx) => {
                      const isSaved = savedIndices.includes(idx);
                      const kindLabel =
                        prop.kind === 'event' ? 'Calendar Event' : prop.kind === 'project' ? 'Project Board' : 'Google Task';
                      return (
                        <motion.div
                          key={`${prop.title}-${idx}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.18, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                          className="bento-card p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#8E8E93]">
                            <span>{kindLabel}</span>
                            <span className="tabular-nums">
                              {prop.date}
                              {prop.startTime ? ` · ${prop.startTime}` : ''}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-[#FAFAFA]">{prop.title}</p>
                          {prop.description && (
                            <p className="text-xs text-[#8E8E93]">{prop.description}</p>
                          )}
                          <button
                            type="button"
                            disabled={isSaved}
                            onClick={() => handleSaveOneProposal(idx, prop)}
                            className={`w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                              isSaved
                                ? 'glass-well text-[#FAFAFA] cursor-default'
                                : 'btn-primary'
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
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}

            {/* 3. SMART CHAT & DRAFTS */}
            {tab === 'chat' && (
              <motion.div
                key="tab-chat"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-3"
              >
                {targetEmailForDraft && (
                  <div className="bento-card-nested p-3 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="text-[#8E8E93]">Sasaran Draft Gmail:</p>
                      <p className="text-[#FAFAFA] font-medium truncate">{targetEmailForDraft.subject}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onClearTargetEmail}
                      className="text-[#8E8E93] hover:text-[#FAFAFA] p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={chatLoading}
                    onClick={() =>
                      triggerQuickPrompt(
                        'Pecah proyek prioritas tinggi saya menjadi 4 langkah tugas kecil yang konkret.',
                        'breakdown'
                      )
                    }
                    className="px-2.5 py-1.5 text-[11px] btn-ghost rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    Pecah Tugas
                  </button>
                  <button
                    type="button"
                    disabled={chatLoading}
                    onClick={() =>
                      triggerQuickPrompt(
                        'Beri evaluasi singkat pengeluaran bulan ini dan kategori yang perlu dihemat.',
                        'finance_insight'
                      )
                    }
                    className="px-2.5 py-1.5 text-[11px] btn-ghost rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    Evaluasi Keuangan
                  </button>
                  <button
                    type="button"
                    disabled={chatLoading}
                    onClick={() => {
                      onChatModeChange('email_draft');
                      setChatInput('Susun draf balasan singkat untuk email terbaru yang belum dibaca.');
                    }}
                    className="px-2.5 py-1.5 text-[11px] btn-ghost rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    Draft Gmail
                  </button>
                </div>

                <div className="space-y-2.5">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-[#8E8E93] py-4">
                      Tanyakan jadwal, proyek, draf email, atau keuangan.
                    </p>
                  ) : (
                    <AnimatePresence initial={false}>
                      {chatMessages.map((msg) => (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 6, scale: 0.99 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className={`rounded-[12px] p-3.5 text-xs leading-relaxed space-y-2.5 border ${
                            msg.role === 'user'
                              ? 'bento-card-nested text-[#FAFAFA] ml-6'
                              : 'bento-card text-[#FAFAFA] mr-2'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{msg.text}</p>

                          {msg.suggestedTasks && msg.suggestedTasks.length > 0 && (
                            <div className="pt-2.5 border-t glass-divider space-y-1.5">
                              <p className="text-[11px] font-mono text-[#8E8E93]">Langkah disarankan:</p>
                              <ul className="space-y-1 text-[#FAFAFA]">
                                {msg.suggestedTasks.map((st, i) => (
                                  <li key={i}>• {st}</li>
                                ))}
                              </ul>
                              <button
                                type="button"
                                onClick={() => onSaveSuggestedTasks(msg.suggestedTasks || [])}
                                className="mt-1 px-2.5 py-1 text-[11px] btn-primary rounded-md cursor-pointer"
                              >
                                Tambahkan ke Tasks
                              </button>
                            </div>
                          )}

                          {msg.emailDraft?.hasDraft && (
                            <div className="pt-2.5 border-t glass-divider space-y-2">
                              <div className="text-[11px] text-[#8E8E93]">
                                <p>Kepada: {msg.emailDraft.to}</p>
                                <p>Subjek: {msg.emailDraft.subject}</p>
                              </div>
                              <p className="p-2.5 glass-well rounded-lg text-[11px] text-[#FAFAFA] whitespace-pre-wrap">
                                {msg.emailDraft.body}
                              </p>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => copyText(msg.id, msg.emailDraft!.body)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] btn-ghost rounded-md cursor-pointer"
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
                                  className="px-2.5 py-1 text-[11px] btn-primary rounded-md cursor-pointer"
                                >
                                  Simpan Draft Gmail
                                </button>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  )}

                  {chatLoading && (
                    <div className="bento-card p-3.5 text-xs text-[#8E8E93] animate-pulse">
                      Menyusun jawaban...
                    </div>
                  )}

                  {chatError && (
                    <div className="bento-card-nested p-3.5 text-xs text-[#FAFAFA] space-y-2">
                      <p>{chatError}</p>
                      {canRetryChat && (
                        <button
                          type="button"
                          disabled={chatLoading}
                          onClick={() => void onRetryChat()}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium btn-ghost rounded-md cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Coba Lagi</span>
                        </button>
                      )}
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Chat Input Footer */}
      {isAuthenticated && tab === 'chat' && (
        <form
          onSubmit={submitChatForm}
          className="p-3 border-t glass-divider flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Tanya asisten atau minta draf..."
            className="flex-1 min-h-[38px] px-3 glass-input rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <button
            type="submit"
            disabled={chatLoading || !chatInput.trim()}
            aria-label="Kirim pesan"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center btn-primary rounded-lg cursor-pointer disabled:opacity-45"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}
    </div>
  );
};
