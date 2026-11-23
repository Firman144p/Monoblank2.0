import React, { useState } from 'react';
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
  activeTab,
  onTabChange,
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

  // Add event local state
  const [evtSummary, setEvtSummary] = useState('');
  const [evtDate, setEvtDate] = useState(today);
  const [evtStart, setEvtStart] = useState('10:00');
  const [evtEnd, setEvtEnd] = useState('11:00');
  const [evtDesc, setEvtDesc] = useState('');
  const [addingEvent, setAddingEvent] = useState(false);

  // Add task local state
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            Google Workspace
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Calendar · Tasks · Classroom · Gmail
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isPreviewMode ? (
            <button
              type="button"
              onClick={onConnectGoogle}
              className="px-3 py-2 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              Hubungkan Akun Google
            </button>
          ) : (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#27272A] bg-[#111113] text-[#FAFAFA] hover:bg-[#18181B] rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Preview Mode Notice */}
      {isPreviewMode && (
        <div className="border border-[#27272A] bg-[#111113] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#FAFAFA]">Mode Preview Terstruktur Aktif</p>
            <p className="text-xs text-[#A1A1AA]">
              Token OAuth Google belum aktif di sesi ini. Seluruh alur interaktif (Calendar, Tasks, Classroom 1-klik, dan Draft Gmail) tetap bisa diuji penuh dengan data contoh.
            </p>
          </div>
          <button
            type="button"
            onClick={onConnectGoogle}
            className="px-3 py-1.5 text-xs font-medium border border-[#27272A] bg-[#09090B] text-[#FAFAFA] hover:bg-[#18181B] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            Otorisasi Google
          </button>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="border border-amber-800/60 bg-amber-950/20 rounded-lg p-3 text-xs text-amber-200 space-y-1">
          {warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#111113] border border-[#27272A] rounded-md overflow-x-auto max-w-full">
        {(
          [
            ['calendar', 'Calendar', Calendar],
            ['tasks', 'Tasks', CheckSquare],
            ['classroom', 'Classroom', BookOpen],
            ['gmail', 'Gmail', Mail],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => onTabChange(key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === key ? 'bg-[#FAFAFA] text-[#09090B]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 1. CALENDAR TAB */}
      {activeTab === 'calendar' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateEvent}
            className="border border-[#27272A] bg-[#111113] rounded-lg p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-[#FAFAFA]">Tambah Event Baru</p>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={evtSummary}
                onChange={(e) => setEvtSummary(e.target.value)}
                placeholder="Judul agenda atau pertemuan..."
                className="md:col-span-5 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
              />
              <input
                type="date"
                value={evtDate}
                onChange={(e) => setEvtDate(e.target.value)}
                className="md:col-span-3 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
              />
              <input
                type="time"
                value={evtStart}
                onChange={(e) => setEvtStart(e.target.value)}
                className="md:col-span-2 min-h-[40px] px-2 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
              />
              <input
                type="time"
                value={evtEnd}
                onChange={(e) => setEvtEnd(e.target.value)}
                className="md:col-span-2 min-h-[40px] px-2 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={evtDesc}
                onChange={(e) => setEvtDesc(e.target.value)}
                placeholder="Catatan atau lokasi (opsional)"
                className="flex-1 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
              />
              <button
                type="submit"
                disabled={addingEvent}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingEvent ? 'Menyimpan...' : 'Simpan Event'}</span>
              </button>
            </div>
          </form>

          <div className="border border-[#27272A] bg-[#111113] rounded-lg divide-y divide-[#27272A]">
            {events.length === 0 ? (
              <p className="p-5 text-sm text-[#71717A]">Tidak ada jadwal mendatang dalam 7 hari ke depan.</p>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium text-[#FAFAFA]">{ev.summary}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] font-mono tabular-nums">
                      <span>{formatIndonesianDate(ev.start)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimeRange(ev.start, ev.end, ev.allDay)}</span>
                      {ev.location && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{ev.location}</span>
                        </>
                      )}
                    </div>
                    {ev.description && <p className="text-xs text-[#71717A]">{ev.description}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRequestEditEvent(ev)}
                      aria-label={`Ubah ${ev.summary}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] rounded-md cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteEvent(ev)}
                      aria-label={`Hapus ${ev.summary}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-red-400 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 2. TASKS TAB */}
      {activeTab === 'tasks' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateTask}
            className="border border-[#27272A] bg-[#111113] rounded-lg p-4 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Tambah tugas baru ke Google Tasks..."
              className="flex-1 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
            />
            <input
              type="date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              className="min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
            />
            <button
              type="submit"
              disabled={addingTask}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addingTask ? 'Menambah...' : 'Tambah Task'}</span>
            </button>
          </form>

          <div className="border border-[#27272A] bg-[#111113] rounded-lg divide-y divide-[#27272A]">
            {tasks.length === 0 ? (
              <p className="p-5 text-sm text-[#71717A]">Belum ada tugas di Google Tasks.</p>
            ) : (
              tasks.map((task) => {
                const done = task.status === 'completed';
                return (
                  <div key={task.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleTask(task)}
                        className={`mt-0.5 min-h-[24px] min-w-[24px] h-6 w-6 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                          done
                            ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                            : 'border-[#3F3F46] hover:border-[#FAFAFA] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <div className="min-w-0">
                        <p className={`text-sm font-medium ${done ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'}`}>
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
                              <span className="truncate max-w-md">{task.notes}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteTask(task)}
                      aria-label={`Hapus ${task.title}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-red-400 rounded-md shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 3. CLASSROOM TAB */}
      {activeTab === 'classroom' && (
        <div className="space-y-6">
          {/* Course Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCourseId('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCourseId === 'all'
                  ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                  : 'bg-[#111113] text-[#A1A1AA] border-[#27272A] hover:text-[#FAFAFA]'
              }`}
            >
              Semua Kelas ({courses.length})
            </button>
            {courses.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCourseId(c.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCourseId === c.id
                    ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                    : 'bg-[#111113] text-[#A1A1AA] border-[#27272A] hover:text-[#FAFAFA]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Coursework with 1-Click "Jadikan Task" */}
          <div className="space-y-2">
            <h2 className="text-xs font-semibold text-[#A1A1AA]">Tugas & Tenggat (Coursework)</h2>
            <div className="border border-[#27272A] bg-[#111113] rounded-lg divide-y divide-[#27272A]">
              {filteredCourseWork.length === 0 ? (
                <p className="p-5 text-sm text-[#71717A]">Tidak ada tugas Classroom aktif.</p>
              ) : (
                filteredCourseWork.map((cw) => (
                  <div
                    key={cw.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-medium text-[#FAFAFA]">{cw.title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                        <span>{cw.courseName}</span>
                        {cw.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Tenggat {cw.dueDate}
                              {cw.dueTime ? ` ${cw.dueTime}` : ''}
                            </span>
                          </>
                        )}
                      </div>
                      {cw.description && <p className="text-xs text-[#71717A]">{cw.description}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {cw.alternateLink && (
                        <a
                          href={cw.alternateLink}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A] rounded-md"
                          aria-label="Buka di Classroom"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onConvertCourseWorkToTask(cw)}
                        disabled={cw.convertedToTask}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          cw.convertedToTask
                            ? 'border border-[#27272A] bg-[#09090B] text-emerald-400 cursor-default'
                            : 'bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7]'
                        }`}
                      >
                        {cw.convertedToTask ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Sudah di Tasks</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Jadikan Task</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Announcements */}
          <div className="space-y-2">
            <h2 className="text-xs font-semibold text-[#A1A1AA]">Pengumuman Kelas</h2>
            <div className="border border-[#27272A] bg-[#111113] rounded-lg divide-y divide-[#27272A]">
              {filteredAnnouncements.length === 0 ? (
                <p className="p-5 text-sm text-[#71717A]">Belum ada pengumuman terbaru.</p>
              ) : (
                filteredAnnouncements.map((ann) => (
                  <div key={ann.id} className="p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                      <span className="font-medium text-[#FAFAFA]">{ann.courseName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatIndonesianDate(ann.updateTime)}</span>
                    </div>
                    <p className="text-sm text-[#E4E4E7] leading-relaxed">{ann.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. GMAIL TAB */}
      {activeTab === 'gmail' && (
        <div className="space-y-4">
          <div className="border border-[#27272A] bg-[#111113] rounded-lg divide-y divide-[#27272A]">
            {emails.length === 0 ? (
              <p className="p-5 text-sm text-[#71717A]">Tidak ada email penting atau belum dibaca.</p>
            ) : (
              emails.map((msg) => {
                const isReplying = replyingEmail?.id === msg.id;
                return (
                  <div key={msg.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                          <span className={msg.unread ? 'font-semibold text-[#FAFAFA]' : ''}>
                            {msg.from}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{msg.unread ? 'Belum dibaca' : 'Penting'}</span>
                        </div>
                        <p className="text-sm font-medium text-[#FAFAFA]">{msg.subject}</p>
                        <p className="text-xs text-[#A1A1AA] leading-relaxed">{msg.snippet}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onAskGeminiEmailDraft(msg)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#27272A] bg-[#09090B] text-[#FAFAFA] hover:bg-[#18181B] rounded-md whitespace-nowrap cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Draft Gemini</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingEmail(isReplying ? null : msg);
                            setDraftBody('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Balas Cepat</span>
                        </button>
                      </div>
                    </div>

                    {isReplying && (
                      <div className="pt-3 border-t border-[#27272A] space-y-2.5">
                        <textarea
                          rows={3}
                          value={draftBody}
                          onChange={(e) => setDraftBody(e.target.value)}
                          placeholder={`Tulis draf balasan untuk ${msg.from}...`}
                          className="w-full p-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReplyingEmail(null)}
                            className="px-3 py-1.5 text-xs text-[#A1A1AA] border border-[#27272A] rounded-md cursor-pointer"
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
                            className="px-4 py-1.5 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md disabled:opacity-50 cursor-pointer"
                          >
                            Simpan ke Draft Gmail
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
