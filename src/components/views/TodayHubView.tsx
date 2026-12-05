import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  Edit3,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CalendarEventItem,
  GeminiDailyBriefing,
  GoogleTaskItem,
} from '../../types/workspace';
import { formatTimeRange, getTodayISO } from '../../utils/formatters';

type TodayFilter = 'all' | 'events' | 'tasks' | 'completed';

interface TodayHubViewProps {
  isAuthenticated: boolean;
  aiConsentAccepted: boolean;
  onAcceptAiConsent: () => void;
  onSignIn: () => void;
  events: CalendarEventItem[];
  tasks: GoogleTaskItem[];
  isPreviewMode: boolean;
  loadingGoogle: boolean;
  briefing: GeminiDailyBriefing | null;
  briefingLoading: boolean;
  briefingError: string | null;
  onRefreshBriefing: () => void;
  onQuickAddTask: (title: string) => Promise<void>;
  onQuickAddEvent: (summary: string, startTime: string, endTime: string) => Promise<void>;
  onToggleTask: (task: GoogleTaskItem) => Promise<void>;
  onRequestDeleteTask: (task: GoogleTaskItem) => void;
  onRequestEditEvent: (event: CalendarEventItem) => void;
  onRequestDeleteEvent: (event: CalendarEventItem) => void;
  onConnectGoogle: () => void;
}

export const TodayHubView: React.FC<TodayHubViewProps> = ({
  isAuthenticated,
  aiConsentAccepted,
  onAcceptAiConsent,
  onSignIn,
  events,
  tasks,
  isPreviewMode,
  loadingGoogle,
  briefing,
  briefingLoading,
  briefingError,
  onRefreshBriefing,
  onQuickAddTask,
  onQuickAddEvent,
  onToggleTask,
  onRequestDeleteTask,
  onRequestEditEvent,
  onRequestDeleteEvent,
  onConnectGoogle,
}) => {
  const today = getTodayISO();
  const [filter, setFilter] = useState<TodayFilter>('all');
  const [inputMode, setInputMode] = useState<'task' | 'event'>('task');
  const [quickTitle, setQuickTitle] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [submitting, setSubmitting] = useState(false);

  const todayEvents = useMemo(
    () => events.filter((ev) => ev.start.startsWith(today)),
    [events, today]
  );

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'completed'),
    [tasks]
  );
  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'completed'),
    [tasks]
  );

  const totalTasksCount = tasks.length;
  const taskCompletionPct =
    totalTasksCount > 0 ? Math.round((completedTasks.length / totalTasksCount) * 100) : 0;
  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - taskCompletionPct / 100);

  const greetingLabel = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat pagi';
    if (hour < 15) return 'Selamat siang';
    if (hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  }, []);

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || submitting) return;
    setSubmitting(true);
    try {
      if (inputMode === 'task') {
        await onQuickAddTask(quickTitle.trim());
      } else {
        await onQuickAddEvent(quickTitle.trim(), startTime, endTime);
      }
      setQuickTitle('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b glass-divider">
        <div>
          <p className="text-xs font-mono text-[#A1A1AA] tabular-nums">
            {greetingLabel} ·{' '}
            {new Intl.DateTimeFormat('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }).format(new Date())}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA] mt-1">
            Today Hub
          </h1>
        </div>

        <div className="flex items-center gap-4">
          {/* Unboxed SVG Progress Ring */}
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 38 38" className="w-8 h-8 -rotate-90 shrink-0" aria-hidden="true">
              <circle
                cx="19"
                cy="19"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="3"
              />
              <circle
                cx="19"
                cy="19"
                r={ringRadius}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>
            <div className="text-xs leading-tight">
              <p className="font-mono font-semibold tabular-nums text-[#FAFAFA]">
                {completedTasks.length}/{totalTasksCount}{' '}
                <span className="text-[#71717A] font-normal">({taskCompletionPct}%)</span>
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                {todayEvents.length} jadwal · {activeTasks.length} tugas aktif
              </p>
            </div>
          </div>

          {isPreviewMode && (
            <button
              type="button"
              onClick={onConnectGoogle}
              className="min-h-[38px] px-3 text-xs font-medium glass-input text-[#FAFAFA] hover:bg-white/[0.08] rounded-lg cursor-pointer"
            >
              Hubungkan Google
            </button>
          )}
        </div>
      </div>

      {/* Top Priority Card: Gemini Daily Briefing */}
      <section
        aria-label="Daily Briefing Gemini"
        className="glass-surface-elevated rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
            <h2 className="text-sm font-semibold text-[#FAFAFA]">Daily Briefing Gemini</h2>
          </div>
          <button
            type="button"
            onClick={onRefreshBriefing}
            disabled={briefingLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium glass-input text-[#E4E4E7] hover:bg-white/[0.08] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${briefingLoading ? 'animate-spin' : ''}`} />
            <span>{briefingLoading ? 'Menyusun...' : briefing ? 'Perbarui' : 'Buat Briefing'}</span>
          </button>
        </div>

        {briefingLoading && !briefing ? (
          <div className="space-y-2.5 animate-pulse">
            <div className="h-5 w-3/4 bg-white/[0.08] rounded" />
            <div className="h-4 w-full bg-white/[0.08] rounded" />
            <div className="h-4 w-5/6 bg-white/[0.08] rounded" />
          </div>
        ) : briefingError ? (
          <div className="text-xs text-red-400 border border-red-900/50 bg-red-950/20 rounded-lg p-3 flex items-center justify-between gap-3">
            <span>{briefingError}</span>
            <button
              type="button"
              onClick={onRefreshBriefing}
              className="underline text-[#FAFAFA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : briefing ? (
          <div className="space-y-4">
            <p className="text-base font-medium text-[#FAFAFA] leading-snug">
              {briefing.focusHeadline}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t glass-divider">
              <div>
                <p className="text-xs font-medium text-[#A1A1AA] mb-2.5">Prioritas Utama</p>
                <ul className="divide-y glass-divider text-sm text-[#E4E4E7]">
                  {briefing.topPriorities.map((item, idx) => (
                    <li
                      key={idx}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-2.5"
                    >
                      <span className="font-mono text-xs text-sky-300 mt-0.5 tabular-nums">
                        0{idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="md:border-l glass-divider md:pl-6 space-y-3 text-xs text-[#A1A1AA] leading-relaxed">
                <div>
                  <span className="font-medium text-[#FAFAFA] block mb-0.5">Saran Jadwal</span>
                  <span>{briefing.scheduleAdvisory}</span>
                </div>
                <div>
                  <span className="font-medium text-[#FAFAFA] block mb-0.5">Keuangan</span>
                  <span>{briefing.financePulse}</span>
                </div>
                <div>
                  <span className="font-medium text-[#FAFAFA] block mb-0.5">Langkah Cepat</span>
                  <span>{briefing.quickWin}</span>
                </div>
              </div>
            </div>
          </div>
        ) : !isAuthenticated ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#A1A1AA]">
            <p>Masuk dengan Google untuk mengaktifkan Daily Briefing.</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Masuk Google
            </button>
          </div>
        ) : !aiConsentAccepted ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#A1A1AA]">
            <p>Ringkasan konteks workspace akan dikirim ke Gemini API.</p>
            <button
              type="button"
              onClick={() => {
                onAcceptAiConsent();
                onRefreshBriefing();
              }}
              className="px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Setuju &amp; Analisis
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#A1A1AA]">
            <p>Ringkasan jadwal, tugas, dan keuangan hari ini.</p>
            <button
              type="button"
              onClick={onRefreshBriefing}
              className="px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Analisis Hari Ini
            </button>
          </div>
        )}
      </section>

      {/* Unified Quick Input Bar */}
      <form
        onSubmit={handleQuickSubmit}
        className="glass-surface rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <div className="flex items-center p-0.5 glass-input rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setInputMode('task')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              inputMode === 'task' ? 'bg-[#FAFAFA] text-[#090A0F]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Task
          </button>
          <button
            type="button"
            onClick={() => setInputMode('event')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              inputMode === 'event' ? 'bg-[#FAFAFA] text-[#090A0F]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Jadwal
          </button>
        </div>

        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder={
            inputMode === 'task'
              ? 'Tambah tugas cepat ke Google Tasks...'
              : 'Tambah jadwal hari ini ke Google Calendar...'
          }
          className="flex-1 min-h-[40px] px-3 glass-input rounded-lg text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
        />

        {inputMode === 'event' && (
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              aria-label="Jam mulai"
              className="min-h-[40px] px-2 glass-input rounded-lg text-xs font-mono text-[#FAFAFA]"
            />
            <span className="text-xs text-[#71717A]">–</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              aria-label="Jam selesai"
              className="min-h-[40px] px-2 glass-input rounded-lg text-xs font-mono text-[#FAFAFA]"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !quickTitle.trim()}
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] hover:bg-[#E4E4E7] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{submitting ? 'Menyimpan' : 'Tambah'}</span>
        </button>
      </form>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 glass-surface rounded-lg overflow-x-auto">
          {(
            [
              ['all', 'Semua'],
              ['events', `Jadwal (${todayEvents.length})`],
              ['tasks', `Tugas (${activeTasks.length})`],
              ['completed', `Selesai (${completedTasks.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key ? 'bg-[#FAFAFA] text-[#090A0F]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Unified Schedule & Tasks Feed */}
      {loadingGoogle ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 glass-surface rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {(filter === 'all' || filter === 'events') && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#A1A1AA]">
                <Calendar className="w-3.5 h-3.5" />
                <span>Jadwal</span>
              </div>
              {todayEvents.length === 0 ? (
                <div className="glass-surface rounded-2xl p-5 text-sm text-[#71717A]">
                  Tidak ada jadwal hari ini.
                </div>
              ) : (
                <div className="glass-surface rounded-2xl divide-y glass-divider overflow-hidden">
                  {todayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-4 flex items-start justify-between gap-3 glass-hover transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-4 min-w-0">
                        <span className="sm:w-28 shrink-0 text-xs font-mono font-medium tabular-nums text-sky-300 sm:pt-0.5">
                          {formatTimeRange(ev.start, ev.end, ev.allDay)}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-medium text-[#FAFAFA] truncate">{ev.summary}</p>
                          {(ev.location || ev.description) && (
                            <p className="text-xs text-[#A1A1AA] line-clamp-1">
                              {[ev.location, ev.description].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRequestEditEvent(ev)}
                          aria-label={`Ubah ${ev.summary}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteEvent(ev)}
                          aria-label={`Hapus ${ev.summary}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-red-400 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {(filter === 'all' || filter === 'tasks' || filter === 'completed') && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#A1A1AA]">
                <CheckSquare className="w-3.5 h-3.5" />
                <span>{filter === 'completed' ? 'Tugas Selesai' : 'Tugas'}</span>
              </div>
              {(() => {
                const list =
                  filter === 'completed'
                    ? completedTasks
                    : filter === 'tasks'
                    ? activeTasks
                    : activeTasks;
                if (list.length === 0) {
                  return (
                    <div className="glass-surface rounded-2xl p-5 text-sm text-[#71717A]">
                      {filter === 'completed' ? 'Belum ada tugas selesai.' : 'Semua tugas selesai.'}
                    </div>
                  );
                }
                return (
                  <div className="glass-surface rounded-2xl divide-y glass-divider overflow-hidden">
                    {list.map((task) => {
                      const done = task.status === 'completed';
                      return (
                        <div
                          key={task.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 glass-hover transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => onToggleTask(task)}
                              aria-label={done ? 'Tandai belum selesai' : 'Tandai selesai'}
                              className={`mt-0.5 min-h-[24px] min-w-[24px] h-6 w-6 rounded-md border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                                done
                                  ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#090A0F]'
                                  : 'border-white/25 hover:border-[#FAFAFA] text-transparent'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-medium ${
                                  done ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'
                                }`}
                              >
                                {task.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A] mt-0.5">
                                {task.due && <span className="font-mono tabular-nums">Tenggat {task.due}</span>}
                                {task.sourceLabel && (
                                  <>
                                    {task.due && <span aria-hidden="true">·</span>}
                                    <span>{task.sourceLabel}</span>
                                  </>
                                )}
                                {task.notes && (
                                  <>
                                    {(task.due || task.sourceLabel) && <span aria-hidden="true">·</span>}
                                    <span className="truncate max-w-xs">{task.notes}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRequestDeleteTask(task)}
                            aria-label={`Hapus ${task.title}`}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-red-400 rounded-lg transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
