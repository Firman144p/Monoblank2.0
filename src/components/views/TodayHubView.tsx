import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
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
  WorkspaceRoutine,
} from '../../types/workspace';
import { formatTimeRange, getTodayISO } from '../../utils/formatters';

type TodayTaskFilter = 'all' | 'active' | 'completed';

interface TodayHubViewProps {
  isAuthenticated: boolean;
  events: CalendarEventItem[];
  tasks: GoogleTaskItem[];
  routines: WorkspaceRoutine[];
  isPreviewMode: boolean;
  loadingGoogle: boolean;
  briefing: GeminiDailyBriefing | null;
  briefingLoading: boolean;
  briefingError: string | null;
  onRefreshBriefing: () => void;
  onSignIn: () => void;
  onQuickAddTask: (title: string) => Promise<void>;
  onToggleTask: (task: GoogleTaskItem) => Promise<void>;
  onRequestDeleteTask: (task: GoogleTaskItem) => void;
  onRequestEditEvent: (event: CalendarEventItem) => void;
  onRequestDeleteEvent: (event: CalendarEventItem) => void;
  onConnectGoogle: () => void;
}

const WEEKDAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function toDotTime(rangeLabel: string): string {
  return rangeLabel.replace(/:/g, '.');
}

export const TodayHubView: React.FC<TodayHubViewProps> = ({
  isAuthenticated,
  events,
  tasks,
  routines,
  isPreviewMode,
  loadingGoogle,
  briefing,
  briefingLoading,
  briefingError,
  onRefreshBriefing,
  onSignIn,
  onQuickAddTask,
  onToggleTask,
  onRequestDeleteTask,
  onRequestEditEvent,
  onRequestDeleteEvent,
  onConnectGoogle,
}) => {
  const today = getTodayISO();
  const [taskFilter, setTaskFilter] = useState<TodayTaskFilter>('all');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  const todayEvents = useMemo(
    () =>
      events
        .filter((ev) => ev.start.startsWith(today))
        .sort((a, b) => a.start.localeCompare(b.start)),
    [events, today]
  );

  // Determine the ongoing or next upcoming event for the glowing white dot indicator
  const highlightedEventId = useMemo(() => {
    if (todayEvents.length === 0) return null;
    const nowMs = Date.now();
    const ongoing = todayEvents.find((ev) => {
      if (ev.allDay) return false;
      const startMs = new Date(ev.start).getTime();
      const endMs = new Date(ev.end).getTime();
      return !Number.isNaN(startMs) && !Number.isNaN(endMs) && nowMs >= startMs && nowMs <= endMs;
    });
    if (ongoing) return ongoing.id;
    const upcoming = todayEvents.find((ev) => {
      if (ev.allDay) return false;
      const startMs = new Date(ev.start).getTime();
      return !Number.isNaN(startMs) && startMs > nowMs;
    });
    return upcoming ? upcoming.id : todayEvents[0].id;
  }, [todayEvents]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'completed'),
    [tasks]
  );
  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'completed'),
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'active') return activeTasks;
    if (taskFilter === 'completed') return completedTasks;
    return [...activeTasks, ...completedTasks];
  }, [taskFilter, activeTasks, completedTasks]);

  const totalTasksCount = tasks.length;
  const taskCompletionPct =
    totalTasksCount > 0 ? Math.round((completedTasks.length / totalTasksCount) * 100) : 0;

  const greetingLabel = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat pagi';
    if (hour < 15) return 'Selamat siang';
    if (hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  }, []);

  // Weekly 7-day monochrome bar data (routines + today's completed tasks)
  const weeklyStats = useMemo(() => {
    const days: Array<{ iso: string; label: string; count: number; isToday: boolean }> = [];
    const base = new Date();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(base);
      d.setDate(base.getDate() - offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${dayNum}`;
      const routineHits = routines.filter((r) => r.completedDates.includes(iso)).length;
      const taskHits = iso === today ? completedTasks.length : 0;
      days.push({
        iso,
        label: WEEKDAY_SHORT[d.getDay()],
        count: routineHits + taskHits,
        isToday: iso === today,
      });
    }
    const maxCount = Math.max(1, ...days.map((d) => d.count));
    const weeklyTotal = days.reduce((sum, d) => sum + d.count, 0);
    return { days, maxCount, weeklyTotal };
  }, [routines, completedTasks.length, today]);

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || addingTask) return;
    setAddingTask(true);
    try {
      await onQuickAddTask(newTaskTitle.trim());
      setNewTaskTitle('');
    } finally {
      setAddingTask(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT EXECUTION COLUMN (8 cols) */}
      <div className="lg:col-span-8 space-y-5">
        {/* Card: Timeline Jadwal Hari Ini */}
        <motion.section
          aria-label="Timeline Jadwal Hari Ini"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="bento-card p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Timeline Jadwal Hari Ini
              </h2>
              <p className="text-xs text-[#8E8E93] mt-0.5">
                Agenda aktif &amp; slot waktu berikutnya
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#8E8E93] px-2.5 py-1 glass-chip rounded-md">
              {todayEvents.length} agenda
            </span>
          </div>

          {loadingGoogle ? (
            <div className="space-y-2.5">
              {[1, 2].map((i) => (
                <div key={i} className="h-14 bento-card-nested rounded-lg animate-pulse" />
              ))}
            </div>
          ) : todayEvents.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#8E8E93]">
              Tidak ada jadwal hari ini.
            </p>
          ) : (
            <div className="relative pl-6 space-y-1.5">
              {/* Minimalist Vertical Track */}
              <div
                aria-hidden="true"
                className="absolute left-[6px] top-3 bottom-3 w-px bg-white/[0.10]"
              />

              {todayEvents.map((ev) => {
                const isActive = ev.id === highlightedEventId;
                return (
                  <div
                    key={ev.id}
                    className={`group relative py-3 px-3.5 rounded-[10px] flex items-start justify-between gap-3 transition-all ${
                      isActive
                        ? 'bento-card-nested'
                        : 'border border-transparent hover:bg-white/[0.04]'
                    }`}
                  >
                    {/* Timeline Node Dot with Subtle Pulse Halo on Active */}
                    {isActive && (
                      <motion.span
                        aria-hidden="true"
                        animate={{ scale: [1, 2.1, 1], opacity: [0.55, 0, 0.55] }}
                        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                        className="absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full bg-white/60 pointer-events-none"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full border-2 border-[#0B0D13] transition-all ${
                        isActive
                          ? 'bg-[#FAFAFA] shadow-[0_0_12px_rgba(255,255,255,0.85)]'
                          : 'bg-white/25'
                      }`}
                    />

                    <div className="min-w-0 space-y-1">
                      <p
                        className={`text-xs font-mono tabular-nums ${
                          isActive ? 'text-[#FAFAFA] font-medium' : 'text-[#8E8E93]'
                        }`}
                      >
                        {toDotTime(formatTimeRange(ev.start, ev.end, ev.allDay))}
                      </p>
                      <p className="text-sm font-medium text-[#FAFAFA] leading-snug break-words">
                        {ev.summary}
                      </p>
                      {(ev.location || ev.description) && (
                        <p className="text-xs text-[#8E8E93] line-clamp-1">
                          {[ev.location, ev.description].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onRequestEditEvent(ev)}
                        aria-label={`Ubah ${ev.summary}`}
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] rounded-md transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteEvent(ev)}
                        aria-label={`Hapus ${ev.summary}`}
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.section>

        {/* Card: Daftar Tugas Aktif */}
        <motion.section
          aria-label="Daftar Tugas Aktif"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="bento-card p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Daftar Tugas Aktif
              </h2>
              <p className="text-xs text-[#8E8E93] mt-0.5 font-mono tabular-nums">
                {activeTasks.length} tersisa · {completedTasks.length} selesai
              </p>
            </div>

            {/* Frosted Glass Segmented Control */}
            <div className="inline-flex items-center p-1 glass-well rounded-lg">
              {(
                [
                  ['all', `Semua (${totalTasksCount})`],
                  ['active', `Aktif (${activeTasks.length})`],
                  ['completed', `Selesai (${completedTasks.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTaskFilter(key)}
                  className={`relative px-3 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    taskFilter === key
                      ? 'text-[#FAFAFA]'
                      : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                  }`}
                >
                  {taskFilter === key && (
                    <motion.span
                      layoutId="today-task-filter-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className="absolute inset-0 rounded-md glass-pill-active pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Task Form with Luminous CTA */}
          <form onSubmit={handleTaskSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Tambah tugas cepat ke Google Tasks..."
              className="flex-1 min-h-[40px] px-3.5 glass-input rounded-lg text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
            />
            <button
              type="submit"
              disabled={addingTask || !newTaskTitle.trim()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs btn-primary rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addingTask ? 'Menyimpan...' : 'New Task'}</span>
            </button>
          </form>

          {/* Task Rows with Smooth Strikethrough Animation */}
          {loadingGoogle ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bento-card-nested rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filteredTasks.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#8E8E93]">
              {taskFilter === 'completed' ? 'Belum ada tugas selesai.' : 'Semua tugas selesai.'}
            </p>
          ) : (
            <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
              <AnimatePresence initial={false}>
                {filteredTasks.map((task) => {
                  const done = task.status === 'completed';
                  return (
                    <motion.div
                      key={task.id}
                      layout="position"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="group py-3 px-2.5 -mx-2.5 rounded-lg flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          onClick={() => onToggleTask(task)}
                          aria-label={done ? 'Tandai belum selesai' : 'Tandai selesai'}
                          className={`mt-0.5 h-5 w-5 rounded-[6px] border flex items-center justify-center transition-all duration-200 shrink-0 cursor-pointer ${
                            done
                              ? 'bg-white text-[#06070B] border-white shadow-[0_0_12px_rgba(255,255,255,0.35)]'
                              : 'glass-well border-white/[0.16] hover:border-white/40 text-transparent'
                          }`}
                        >
                          <Check className={`w-3.5 h-3.5 stroke-[2.5] transition-transform duration-200 ${done ? 'scale-100' : 'scale-50'}`} />
                        </motion.button>

                        <div className="min-w-0 flex-1">
                          <span className="relative inline-block max-w-full align-top">
                            <span
                              className={`text-sm font-medium leading-snug transition-colors duration-200 ${
                                done ? 'text-[#52525B]' : 'text-[#FAFAFA]'
                              }`}
                            >
                              {task.title}
                            </span>
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute left-0 top-[0.65em] h-px bg-[#52525B] transition-all duration-300 ease-out ${
                                done ? 'w-full opacity-100' : 'w-0 opacity-0'
                              }`}
                            />
                          </span>
                          {(task.sourceLabel || task.notes) && (
                            <p className="text-xs text-[#8E8E93] mt-0.5 line-clamp-1">
                              {[task.sourceLabel, task.notes].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {task.due && (
                          <span className="text-[11px] font-mono tabular-nums text-[#8E8E93]">
                            {task.due}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onRequestDeleteTask(task)}
                          aria-label={`Hapus ${task.title}`}
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#52525B] hover:text-[#FAFAFA] rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </motion.section>
      </div>

      {/* RIGHT SUMMARY & AI COLUMN (4 cols) */}
      <div className="lg:col-span-4 space-y-5">
        {/* Card: Ringkasan & Progres Harian */}
        <motion.section
          aria-label="Ringkasan dan Progres Harian"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          className="bento-card p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[#FAFAFA]">
                {greetingLabel}
              </h1>
              <p className="text-xs text-[#8E8E93] mt-1 font-mono tabular-nums">
                {todayEvents.length} jadwal · {activeTasks.length} tugas aktif
              </p>
            </div>
            {isPreviewMode && (
              <button
                type="button"
                onClick={onConnectGoogle}
                className="min-h-[32px] px-2.5 text-[11px] font-medium btn-ghost rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hubungkan
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8E8E93]">Progres Tugas Harian</span>
              <span className="font-mono font-medium tabular-nums text-[#FAFAFA]">
                {completedTasks.length}/{totalTasksCount}{' '}
                <span className="text-[#8E8E93]">({taskCompletionPct}%)</span>
              </span>
            </div>
            <div
              className="h-1.5 w-full glass-well rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={taskCompletionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progres tugas harian"
            >
              <div
                className="h-full bg-gradient-to-r from-white/80 to-white rounded-full shadow-[0_0_10px_rgba(255,255,255,0.45)] transition-[width] duration-300 ease-out"
                style={{ width: `${taskCompletionPct}%` }}
              />
            </div>
          </div>
        </motion.section>

        {/* Card: Gemini Daily Briefing */}
        <motion.section
          aria-label="Gemini Daily Briefing"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="bento-card p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FAFAFA]">
              <Sparkles className="w-3.5 h-3.5 text-[#FAFAFA] shrink-0" />
              <span>Gemini Daily Briefing</span>
            </div>
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={onSignIn}
                className="px-3 py-1.5 text-[11px] font-medium btn-ghost rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk Google
              </button>
            ) : (
              <button
                type="button"
                onClick={onRefreshBriefing}
                disabled={briefingLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium btn-ghost rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${briefingLoading ? 'animate-spin' : ''}`} />
                <span>{briefingLoading ? 'Menyusun...' : briefing ? 'Perbarui' : 'Buat Briefing'}</span>
              </button>
            )}
          </div>

          {briefingError && (
            <p className="text-xs text-[#FAFAFA] bento-card-nested px-3 py-2.5">
              {briefingError}
            </p>
          )}

          {briefing ? (
            <div className="space-y-3 text-xs">
              <p className="text-[#FAFAFA] font-medium leading-relaxed">
                {briefing.focusHeadline}
              </p>
              {briefing.topPriorities.length > 0 && (
                <div className="pt-3 border-t glass-divider space-y-2 text-[#8E8E93]">
                  {briefing.topPriorities.slice(0, 2).map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-[#FAFAFA] tabular-nums shrink-0">
                        0{idx + 1}
                      </span>
                      <span className="leading-snug">{item}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#8E8E93] leading-relaxed">
              Buat ringkasan prioritas harian dari jadwal, tugas, email, dan anggaran Anda.
            </p>
          )}
        </motion.section>

        {/* Card: Aktivitas Mingguan */}
        <motion.section
          aria-label="Aktivitas Mingguan"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          className="bento-card p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Aktivitas Mingguan
              </h2>
              <p className="text-xs text-[#8E8E93] mt-0.5">7 hari terakhir</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-semibold font-mono tabular-nums text-[#FAFAFA] leading-none">
                {weeklyStats.weeklyTotal}
              </p>
              <p className="text-[11px] text-[#52525B] mt-1">selesai</p>
            </div>
          </div>

          {/* Frosted Glass 7-Day Bar Chart */}
          <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
            {weeklyStats.days.map((day, idx) => {
              const heightPct =
                day.count === 0 ? 10 : Math.max(20, Math.round((day.count / weeklyStats.maxCount) * 100));
              return (
                <div key={day.iso} className="flex flex-col items-center justify-end gap-1.5 h-full">
                  <span className="text-[10px] font-mono tabular-nums text-[#8E8E93] min-h-[14px]">
                    {day.count > 0 ? day.count : ''}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{
                        duration: 0.36,
                        delay: 0.1 + idx * 0.035,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      title={`${day.label}: ${day.count} selesai`}
                      className={`origin-bottom w-full max-w-[26px] rounded-t-[5px] transition-colors duration-200 ${
                        day.isToday
                          ? 'bg-gradient-to-t from-white/80 to-white shadow-[0_0_16px_rgba(255,255,255,0.35)]'
                          : day.count > 0
                          ? 'bg-white/[0.14] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                          : 'bg-white/[0.05] border border-white/[0.06]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-mono ${
                      day.isToday ? 'text-[#FAFAFA] font-medium' : 'text-[#52525B]'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </motion.section>
      </div>
    </div>
  );
};
