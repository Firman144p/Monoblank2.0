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
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div>
          <p className="text-xs font-mono text-[#A1A1AA] tabular-nums">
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
        <div className="flex items-center gap-3 text-xs text-[#A1A1AA] font-mono tabular-nums">
          <span>{todayEvents.length} jadwal</span>
          <span aria-hidden="true">·</span>
          <span>{activeTasks.length} tugas aktif</span>
          {isPreviewMode && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onConnectGoogle}
                className="text-[#FAFAFA] underline underline-offset-4 hover:text-[#E4E4E7] cursor-pointer font-sans"
              >
                Mode Preview (Hubungkan Google)
              </button>
            </>
          )}
        </div>
      </div>

      {/* Top Priority Card: Gemini Daily Briefing */}
      <section
        aria-label="Daily Briefing Gemini"
        className="border border-[#27272A] bg-[#111113] rounded-lg p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#FAFAFA] shrink-0" />
            <h2 className="text-sm font-semibold text-[#FAFAFA]">Daily Briefing Gemini</h2>
          </div>
          <button
            type="button"
            onClick={onRefreshBriefing}
            disabled={briefingLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#27272A] bg-[#09090B] text-[#E4E4E7] hover:bg-[#18181B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${briefingLoading ? 'animate-spin' : ''}`} />
            <span>{briefingLoading ? 'Menyusun...' : briefing ? 'Perbarui' : 'Buat Briefing'}</span>
          </button>
        </div>

        {briefingLoading && !briefing ? (
          <div className="space-y-2.5 animate-pulse">
            <div className="h-5 w-3/4 bg-[#18181B] rounded" />
            <div className="h-4 w-full bg-[#18181B] rounded" />
            <div className="h-4 w-5/6 bg-[#18181B] rounded" />
          </div>
        ) : briefingError ? (
          <div className="text-xs text-red-400 border border-red-900/50 bg-red-950/20 rounded-md p-3 flex items-center justify-between gap-3">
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#27272A]">
              <div>
                <p className="text-xs font-medium text-[#A1A1AA] mb-2">Prioritas Utama</p>
                <ul className="space-y-1.5 text-sm text-[#E4E4E7]">
                  {briefing.topPriorities.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-xs text-[#71717A] mt-0.5 tabular-nums">
                        0{idx + 1}.
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-3 text-xs text-[#A1A1AA] leading-relaxed">
                <div>
                  <span className="font-medium text-[#FAFAFA] block mb-0.5">Saran Jadwal</span>
                  <span>{briefing.scheduleAdvisory}</span>
                </div>
                <div>
                  <span className="font-medium text-[#FAFAFA] block mb-0.5">Denyut Keuangan Bulan Ini</span>
                  <span>{briefing.financePulse}</span>
                </div>
                <div>
                  <span className="font-medium text-[#FAFAFA] block mb-0.5">Langkah Cepat (&lt;15 mnt)</span>
                  <span>{briefing.quickWin}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#A1A1AA]">
            <p>
              Ringkas fokus hari ini berdasarkan jadwal Calendar, tugas aktif, tenggat Classroom, email penting, dan pengeluaran bulan ini.
            </p>
            <button
              type="button"
              onClick={onRefreshBriefing}
              className="px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              Analisis Hari Ini
            </button>
          </div>
        )}
      </section>

      {/* Unified Quick Input Bar */}
      <form
        onSubmit={handleQuickSubmit}
        className="border border-[#27272A] bg-[#111113] rounded-lg p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <div className="flex items-center p-0.5 bg-[#09090B] border border-[#27272A] rounded-md shrink-0">
          <button
            type="button"
            onClick={() => setInputMode('task')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              inputMode === 'task' ? 'bg-[#FAFAFA] text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Task
          </button>
          <button
            type="button"
            onClick={() => setInputMode('event')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              inputMode === 'event' ? 'bg-[#FAFAFA] text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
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
          className="flex-1 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
        />

        {inputMode === 'event' && (
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              aria-label="Jam mulai"
              className="min-h-[40px] px-2 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
            />
            <span className="text-xs text-[#71717A]">–</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              aria-label="Jam selesai"
              className="min-h-[40px] px-2 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !quickTitle.trim()}
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{submitting ? 'Menyimpan' : 'Tambah'}</span>
        </button>
      </form>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#111113] border border-[#27272A] rounded-md overflow-x-auto">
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
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key ? 'bg-[#FAFAFA] text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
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
            <div key={i} className="h-16 border border-[#27272A] bg-[#111113] rounded-lg animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {(filter === 'all' || filter === 'events') && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#A1A1AA]">
                <Calendar className="w-3.5 h-3.5" />
                <span>Jadwal Hari Ini</span>
              </div>
              {todayEvents.length === 0 ? (
                <div className="border border-[#27272A] bg-[#111113] rounded-lg p-5 text-sm text-[#71717A]">
                  Belum ada jadwal untuk hari ini. Gunakan bilah input di atas untuk menambahkan event.
                </div>
              ) : (
                <div className="border border-[#27272A] bg-[#111113] rounded-lg divide-y divide-[#27272A]">
                  {todayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-4 flex items-start justify-between gap-3 hover:bg-[#18181B]/60 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-medium text-[#FAFAFA] truncate">{ev.summary}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] font-mono tabular-nums">
                          <span>{formatTimeRange(ev.start, ev.end, ev.allDay)}</span>
                          {ev.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-sans">{ev.location}</span>
                            </>
                          )}
                        </div>
                        {ev.description && (
                          <p className="text-xs text-[#71717A] line-clamp-1">{ev.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRequestEditEvent(ev)}
                          aria-label={`Ubah ${ev.summary}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] rounded-md transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteEvent(ev)}
                          aria-label={`Hapus ${ev.summary}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-red-400 rounded-md transition-colors cursor-pointer"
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
                <span>{filter === 'completed' ? 'Tugas Selesai' : 'Daftar Tugas (Google Tasks)'}</span>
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
                    <div className="border border-[#27272A] bg-[#111113] rounded-lg p-5 text-sm text-[#71717A]">
                      {filter === 'completed'
                        ? 'Belum ada tugas yang selesai.'
                        : 'Semua tugas sudah selesai atau daftar masih kosong.'}
                    </div>
                  );
                }
                return (
                  <div className="border border-[#27272A] bg-[#111113] rounded-lg divide-y divide-[#27272A]">
                    {list.map((task) => {
                      const done = task.status === 'completed';
                      return (
                        <div
                          key={task.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#18181B]/60 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => onToggleTask(task)}
                              aria-label={done ? 'Tandai belum selesai' : 'Tandai selesai'}
                              className={`mt-0.5 min-h-[24px] min-w-[24px] h-6 w-6 rounded border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                                done
                                  ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                                  : 'border-[#3F3F46] hover:border-[#FAFAFA] text-transparent'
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
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-red-400 rounded-md transition-colors shrink-0 cursor-pointer"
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
