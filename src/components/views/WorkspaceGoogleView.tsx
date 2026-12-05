import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  CheckSquare,
  Edit3,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalendarEventItem,
  ClassroomAnnouncement,
  ClassroomCourse,
  ClassroomCourseWork,
  GmailMessageSummary,
  GoogleSubTab,
  GoogleTaskItem,
} from '../../types/workspace';
import { formatIndonesianDate, formatTimeRange, getTodayISO } from '../../utils/formatters';

interface WorkspaceGoogleViewProps {
  activeTab: GoogleSubTab;
  onTabChange: (tab: GoogleSubTab) => void;
  isPreviewMode: boolean;
  loading: boolean;
  warnings: string[];
  events: CalendarEventItem[];
  tasks: GoogleTaskItem[];
  courses: ClassroomCourse[];
  announcements: ClassroomAnnouncement[];
  courseWork: ClassroomCourseWork[];
  emails: GmailMessageSummary[];
  onRefresh: () => void;
  onConnectGoogle: () => void;
  onAddEvent: (data: { summary: string; date: string; startTime: string; endTime: string; description?: string }) => Promise<void>;
  onRequestEditEvent: (event: CalendarEventItem) => void;
  onRequestDeleteEvent: (event: CalendarEventItem) => void;
  onAddTask: (data: { title: string; due?: string; notes?: string }) => Promise<void>;
  onToggleTask: (task: GoogleTaskItem) => Promise<void>;
  onRequestDeleteTask: (task: GoogleTaskItem) => void;
  onConvertCourseWorkToTask: (cw: ClassroomCourseWork) => Promise<void>;
  onRequestSaveGmailDraft: (data: { to: string; subject: string; body: string; threadId?: string }) => void;
  onAskGeminiEmailDraft: (email: GmailMessageSummary) => void;
}

export const WorkspaceGoogleView: React.FC<WorkspaceGoogleViewProps> = ({
  isPreviewMode,
  loading,
  warnings,
  events,
  tasks,
  courses,
  announcements,
  courseWork,
  emails,
  onRefresh,
  onConnectGoogle,
  onAddEvent,
  onRequestEditEvent,
  onRequestDeleteEvent,
  onAddTask,
  onToggleTask,
  onRequestDeleteTask,
  onConvertCourseWorkToTask,
  onRequestSaveGmailDraft,
  onAskGeminiEmailDraft,
}) => {
  const today = getTodayISO();

  // Calendar composer toggle
  const [showEventComposer, setShowEventComposer] = useState(false);
  const [evtSummary, setEvtSummary] = useState('');
  const [evtDate, setEvtDate] = useState(today);
  const [evtStart, setEvtStart] = useState('10:00');
  const [evtEnd, setEvtEnd] = useState('11:00');
  const [evtDesc, setEvtDesc] = useState('');
  const [addingEvent, setAddingEvent] = useState(false);

  // Tasks quick entry
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(today);
  const [addingTask, setAddingTask] = useState(false);

  // Classroom filter
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');

  // Gmail draft composer
  const [replyingEmail, setReplyingEmail] = useState<GmailMessageSummary | null>(null);
  const [draftBody, setDraftBody] = useState('');

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtSummary.trim() || addingEvent) return;
    setAddingEvent(true);
    try {
      await onAddEvent({
        summary: evtSummary.trim(),
        date: evtDate,
        startTime: evtStart,
        endTime: evtEnd,
        description: evtDesc.trim() || undefined,
      });
      setEvtSummary('');
      setEvtDesc('');
      setShowEventComposer(false);
    } finally {
      setAddingEvent(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || addingTask) return;
    setAddingTask(true);
    try {
      await onAddTask({
        title: taskTitle.trim(),
        due: taskDue || undefined,
      });
      setTaskTitle('');
    } finally {
      setAddingTask(false);
    }
  };

  const filteredCourseWork =
    selectedCourseId === 'all'
      ? courseWork
      : courseWork.filter((c) => c.courseId === selectedCourseId);
  const filteredAnnouncements =
    selectedCourseId === 'all'
      ? announcements
      : announcements.filter((a) => a.courseId === selectedCourseId);

  return (
    <div className="space-y-5">
      {/* Unified Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b glass-divider">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#FAFAFA]">
            Google Workspace
          </h1>
          <p className="text-xs text-[#8E8E93] mt-0.5">
            Gmail Penting, Google Calendar, Classroom &amp; Tasks dalam satu tampilan paralel
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isPreviewMode ? (
            <button
              type="button"
              onClick={onConnectGoogle}
              className="px-3.5 py-2 text-xs btn-primary rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Hubungkan Google
            </button>
          ) : (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-ghost rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Preview Mode Notice */}
      {isPreviewMode && (
        <div className="bento-card px-5 py-3 flex items-center justify-between gap-3">
          <p className="text-xs text-[#8E8E93]">
            Mode Preview aktif dengan data contoh. Hubungkan akun Google untuk sinkronisasi langsung.
          </p>
          <button
            type="button"
            onClick={onConnectGoogle}
            className="px-3 py-1.5 text-xs font-medium btn-ghost rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Otorisasi
          </button>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="bento-card-nested p-4 text-xs text-[#8E8E93] space-y-1">
          {warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      )}

      {/* 3-COLUMN PARALLEL GRID: Gmail Penting | Google Calendar | Google Classroom */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Column 1: Gmail Penting */}
        <motion.section
          aria-label="Gmail Penting"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="bento-card p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b glass-divider">
            <div className="flex items-center gap-2 min-w-0">
              <Mail className="w-4 h-4 text-[#FAFAFA] shrink-0" />
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA] truncate">
                Gmail Penting
              </h2>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] px-2 py-0.5 glass-chip rounded-md shrink-0">
              {emails.length}
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto max-h-[540px] pr-0.5">
            {emails.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8E8E93]">
                Tidak ada email penting.
              </p>
            ) : (
              emails.map((msg) => {
                const isReplying = replyingEmail?.id === msg.id;
                return (
                  <div
                    key={msg.id}
                    className="bento-card-nested p-4 space-y-3"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`truncate ${msg.unread ? 'font-semibold text-[#FAFAFA]' : 'text-[#8E8E93]'}`}>
                          {msg.from}
                        </span>
                        <span className="font-mono text-[#52525B] shrink-0">
                          {msg.unread ? 'Baru' : 'Penting'}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#FAFAFA] leading-snug">
                        {msg.subject}
                      </p>
                      <p className="text-xs text-[#8E8E93] leading-relaxed line-clamp-3">
                        {msg.snippet}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onAskGeminiEmailDraft(msg)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium btn-ghost rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3 text-[#FAFAFA]" />
                        <span>Draft Gemini</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingEmail(isReplying ? null : msg);
                          setDraftBody('');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] btn-primary rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>Balas</span>
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {isReplying && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                          className="pt-3 border-t glass-divider space-y-2.5"
                        >
                          <textarea
                            rows={3}
                            value={draftBody}
                            onChange={(e) => setDraftBody(e.target.value)}
                            placeholder={`Tulis draf balasan untuk ${msg.from}...`}
                            className="w-full p-2.5 glass-input rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#52525B]"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReplyingEmail(null)}
                              className="px-2.5 py-1.5 text-[11px] btn-ghost rounded-lg cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={!draftBody.trim()}
                              onClick={() => {
                                onRequestSaveGmailDraft({
                                  to: msg.from,
                                  subject: msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`,
                                  body: draftBody.trim(),
                                  threadId: msg.threadId,
                                });
                                setReplyingEmail(null);
                                setDraftBody('');
                              }}
                              className="px-3 py-1.5 text-[11px] btn-primary rounded-lg disabled:opacity-45 cursor-pointer"
                            >
                              Simpan Draft
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        </motion.section>

        {/* Column 2: Google Calendar */}
        <motion.section
          aria-label="Google Calendar"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="bento-card p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b glass-divider">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-4 h-4 text-[#FAFAFA] shrink-0" />
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA] truncate">
                Google Calendar
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] px-2 py-0.5 glass-chip rounded-md">
                {events.length}
              </span>
              <button
                type="button"
                onClick={() => setShowEventComposer((v) => !v)}
                aria-label="Tambah agenda calendar"
                className="min-h-[28px] px-2 inline-flex items-center gap-1 text-[11px] font-medium btn-ghost rounded-md cursor-pointer"
              >
                {showEventComposer ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{showEventComposer ? 'Tutup' : 'Agenda'}</span>
              </button>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {showEventComposer && (
              <motion.form
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleCreateEvent}
                className="bento-card-nested p-3.5 space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={evtSummary}
                  onChange={(e) => setEvtSummary(e.target.value)}
                  placeholder="Nama agenda baru..."
                  className="w-full min-h-[36px] px-3 glass-input rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#52525B]"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="date"
                    value={evtDate}
                    onChange={(e) => setEvtDate(e.target.value)}
                    className="col-span-3 sm:col-span-1 min-h-[36px] px-2 glass-input rounded-lg text-[11px] font-mono tabular-nums text-[#FAFAFA]"
                  />
                  <input
                    type="time"
                    value={evtStart}
                    onChange={(e) => setEvtStart(e.target.value)}
                    className="min-h-[36px] px-2 glass-input rounded-lg text-[11px] font-mono tabular-nums text-[#FAFAFA]"
                  />
                  <input
                    type="time"
                    value={evtEnd}
                    onChange={(e) => setEvtEnd(e.target.value)}
                    className="min-h-[36px] px-2 glass-input rounded-lg text-[11px] font-mono tabular-nums text-[#FAFAFA]"
                  />
                </div>
                <input
                  type="text"
                  value={evtDesc}
                  onChange={(e) => setEvtDesc(e.target.value)}
                  placeholder="Lokasi / catatan (opsional)"
                  className="w-full min-h-[36px] px-3 glass-input rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#52525B]"
                />
                <button
                  type="submit"
                  disabled={addingEvent}
                  className="w-full min-h-[36px] text-xs btn-primary rounded-lg cursor-pointer"
                >
                  {addingEvent ? 'Menyimpan...' : 'Simpan Event'}
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[540px] pr-0.5">
            {events.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8E8E93]">
                Tidak ada jadwal mendatang.
              </p>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className="bento-card-nested p-4 flex items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-mono tabular-nums text-[#8E8E93]">
                      {formatIndonesianDate(ev.start)} · {formatTimeRange(ev.start, ev.end, ev.allDay)}
                    </p>
                    <p className="text-sm font-medium text-[#FAFAFA] leading-snug">
                      {ev.summary}
                    </p>
                    {(ev.location || ev.description) && (
                      <p className="text-xs text-[#8E8E93] line-clamp-2">
                        {[ev.location, ev.description].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRequestEditEvent(ev)}
                      aria-label={`Ubah ${ev.summary}`}
                      className="min-h-[30px] min-w-[30px] flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] rounded-md cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteEvent(ev)}
                      aria-label={`Hapus ${ev.summary}`}
                      className="min-h-[30px] min-w-[30px] flex items-center justify-center text-[#52525B] hover:text-[#FAFAFA] rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.section>

        {/* Column 3: Google Classroom */}
        <motion.section
          aria-label="Google Classroom"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="bento-card p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b glass-divider">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-[#FAFAFA] shrink-0" />
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA] truncate">
                Google Classroom
              </h2>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] px-2 py-0.5 glass-chip rounded-md shrink-0">
              {filteredCourseWork.length}
            </span>
          </div>

          {courses.length > 0 && (
            <select
              aria-label="Filter kelas Classroom"
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full min-h-[36px] px-3 glass-input rounded-lg text-xs text-[#FAFAFA]"
            >
              <option value="all">Semua Kelas ({courses.length})</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto max-h-[500px] pr-0.5">
            {filteredCourseWork.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#8E8E93]">
                Tidak ada tugas kelas.
              </p>
            ) : (
              filteredCourseWork.map((cw) => (
                <div key={cw.id} className="bento-card-nested p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] text-[#8E8E93] truncate">{cw.courseName}</p>
                      <p className="text-sm font-medium text-[#FAFAFA] leading-snug">{cw.title}</p>
                    </div>
                    {cw.alternateLink && /^https?:\/\//i.test(cw.alternateLink) && (
                      <a
                        href={cw.alternateLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-[#8E8E93] hover:text-[#FAFAFA] btn-ghost rounded-md shrink-0"
                        aria-label="Buka di Classroom"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  {cw.dueDate && (
                    <p className="text-[11px] font-mono tabular-nums text-[#8E8E93]">
                      Tenggat {cw.dueDate}
                      {cw.dueTime ? ` · ${cw.dueTime}` : ''}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => onConvertCourseWorkToTask(cw)}
                    disabled={cw.convertedToTask}
                    className={`w-full min-h-[32px] inline-flex items-center justify-center gap-1.5 px-3 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      cw.convertedToTask
                        ? 'glass-well text-[#8E8E93] cursor-default'
                        : 'btn-primary'
                    }`}
                  >
                    {cw.convertedToTask ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Sudah di Tasks</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" />
                        <span>Jadikan Task</span>
                      </>
                    )}
                  </button>
                </div>
              ))
            )}

            {filteredAnnouncements.length > 0 && (
              <div className="pt-2 space-y-2">
                <p className="text-[11px] font-mono text-[#52525B]">Pengumuman Terbaru</p>
                {filteredAnnouncements.slice(0, 3).map((ann) => (
                  <div key={ann.id} className="bento-card-nested p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#8E8E93]">
                      <span className="font-medium text-[#FAFAFA] truncate">{ann.courseName}</span>
                      <span className="font-mono tabular-nums text-[#52525B] shrink-0">
                        {formatIndonesianDate(ann.updateTime)}
                      </span>
                    </div>
                    <p className="text-xs text-[#8E8E93] leading-relaxed line-clamp-3">
                      {ann.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.section>
      </div>

      {/* Google Tasks Bento Section */}
      <motion.section
        aria-label="Google Tasks"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
        className="bento-card p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b glass-divider">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#FAFAFA]" />
            <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
              Google Tasks
            </h2>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] px-2 py-0.5 glass-chip rounded-md">
            {tasks.filter((t) => t.status !== 'completed').length} aktif / {tasks.length} total
          </span>
        </div>

        <form onSubmit={handleCreateTask} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            required
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Tambah tugas Google Tasks..."
            className="flex-1 min-h-[40px] px-3.5 glass-input rounded-lg text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <input
            type="date"
            value={taskDue}
            onChange={(e) => setTaskDue(e.target.value)}
            className="min-h-[40px] px-3 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
          />
          <button
            type="submit"
            disabled={addingTask}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs btn-primary rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{addingTask ? 'Menambah...' : 'Tambah Task'}</span>
          </button>
        </form>

        {tasks.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#8E8E93]">Belum ada tugas.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {tasks.map((task) => {
              const done = task.status === 'completed';
              return (
                <div
                  key={task.id}
                  className="bento-card-nested px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task)}
                      aria-label={done ? 'Tandai belum selesai' : 'Tandai selesai'}
                      className={`mt-0.5 h-5 w-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        done
                          ? 'bg-white border-white text-[#06070B] shadow-[0_0_10px_rgba(255,255,255,0.3)]'
                          : 'glass-well border-white/[0.16] hover:border-white/40 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <div className="min-w-0">
                      <p className={`text-sm font-medium truncate ${done ? 'line-through text-[#52525B]' : 'text-[#FAFAFA]'}`}>
                        {task.title}
                      </p>
                      {(task.due || task.sourceLabel) && (
                        <p className="text-[11px] font-mono tabular-nums text-[#8E8E93] mt-0.5 truncate">
                          {[task.due ? `Tenggat ${task.due}` : '', task.sourceLabel].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteTask(task)}
                    aria-label={`Hapus ${task.title}`}
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#52525B] hover:text-[#FAFAFA] rounded-md shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </motion.section>
    </div>
  );
};
