import React, { useEffect, useState } from 'react';
import { Check, Pin, Plus, Trash2 } from 'lucide-react';
import { WorkspaceNote, WorkspaceRoutine } from '../../types/workspace';
import { BLUEPRINT_LIMITS, formatIndonesianDate, getTodayISO } from '../../utils/formatters';

interface ScratchpadRoutinesViewProps {
  notes: WorkspaceNote[];
  routines: WorkspaceRoutine[];
  onCreateNote: (title: string, content: string) => Promise<WorkspaceNote>;
  onUpdateNote: (id: string, patch: Partial<Pick<WorkspaceNote, 'title' | 'content' | 'pinned'>>) => Promise<void>;
  onRequestDeleteNote: (note: WorkspaceNote) => void;
  onCreateRoutine: (title: string) => Promise<void>;
  onToggleRoutineToday: (routine: WorkspaceRoutine) => Promise<void>;
  onRequestDeleteRoutine: (routine: WorkspaceRoutine) => void;
}

export const ScratchpadRoutinesView: React.FC<ScratchpadRoutinesViewProps> = ({
  notes,
  routines,
  onCreateNote,
  onUpdateNote,
  onRequestDeleteNote,
  onCreateRoutine,
  onToggleRoutineToday,
  onRequestDeleteRoutine,
}) => {
  const today = getTodayISO();
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(notes[0]?.id ?? null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [saveLabel, setSaveLabel] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [quickCaptureText, setQuickCaptureText] = useState('');
  const [routineInput, setRoutineInput] = useState('');

  const activeNote = notes.find((n) => n.id === selectedNoteId) || notes[0] || null;

  useEffect(() => {
    if (activeNote) {
      setSelectedNoteId(activeNote.id);
      setDraftTitle(activeNote.title);
      setDraftContent(activeNote.content);
    } else {
      setDraftTitle('');
      setDraftContent('');
    }
  }, [activeNote?.id]);

  // Debounced real-time save when editing current note
  useEffect(() => {
    if (!activeNote) return;
    if (draftTitle === activeNote.title && draftContent === activeNote.content) return;
    setSaveLabel('saving');
    const timer = window.setTimeout(async () => {
      await onUpdateNote(activeNote.id, {
        title: draftTitle.slice(0, BLUEPRINT_LIMITS.NOTE_TITLE_MAX),
        content: draftContent.slice(0, BLUEPRINT_LIMITS.NOTE_CONTENT_MAX),
      });
      setSaveLabel('saved');
    }, 550);
    return () => window.clearTimeout(timer);
  }, [draftTitle, draftContent, activeNote?.id]);

  const handleQuickCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCaptureText.trim()) return;
    const lines = quickCaptureText.trim().split('\n');
    const title = lines[0].slice(0, BLUEPRINT_LIMITS.NOTE_TITLE_MAX);
    const content = lines.length > 1 ? lines.slice(1).join('\n') : quickCaptureText.trim();
    const created = await onCreateNote(title, content);
    setSelectedNoteId(created.id);
    setQuickCaptureText('');
  };

  const handleAddRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineInput.trim()) return;
    await onCreateRoutine(routineInput.trim());
    setRoutineInput('');
  };

  const doneTodayCount = routines.filter((r) => r.completedDates.includes(today)).length;
  const routineProgress = routines.length > 0 ? Math.round((doneTodayCount / routines.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            Scratchpad & Rutinitas
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Catatan cepat lintas perangkat & kebiasaan harian tersinkron realtime
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Top: Scratchpad */}
        <section className="lg:col-span-7 space-y-4">
          <form onSubmit={handleQuickCapture} className="flex gap-2">
            <input
              type="text"
              value={quickCaptureText}
              onChange={(e) => setQuickCaptureText(e.target.value)}
              placeholder="Tangkap ide atau catatan cepat lalu Enter..."
              className="flex-1 min-h-[42px] px-3 bg-[#111113] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
            />
            <button
              type="submit"
              disabled={!quickCaptureText.trim()}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catatan Baru</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-12 border border-[#27272A] bg-[#111113] rounded-lg overflow-hidden min-h-[380px]">
            {/* Note List */}
            <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-[#27272A] divide-y divide-[#27272A] max-h-[420px] overflow-y-auto">
              {notes.length === 0 ? (
                <p className="p-4 text-xs text-[#71717A]">Belum ada catatan. Ketik di atas untuk membuat catatan pertama.</p>
              ) : (
                notes.map((n) => {
                  const selected = activeNote?.id === n.id;
                  return (
                    <div
                      key={n.id}
                      onClick={() => setSelectedNoteId(n.id)}
                      className={`p-3.5 cursor-pointer transition-colors ${
                        selected ? 'bg-[#18181B]' : 'hover:bg-[#18181B]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-[#FAFAFA] truncate">
                          {n.title || 'Tanpa judul'}
                        </p>
                        {n.pinned && <Pin className="w-3 h-3 text-[#FAFAFA] shrink-0 mt-1" />}
                      </div>
                      <p className="text-xs text-[#71717A] line-clamp-2 mt-1">
                        {n.content || 'Catatan kosong'}
                      </p>
                      <p className="text-[11px] font-mono text-[#52525B] mt-2 tabular-nums">
                        {formatIndonesianDate(n.updatedAt)}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Active Note Editor */}
            <div className="md:col-span-7 p-4 flex flex-col">
              {activeNote ? (
                <>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
                    <span className="text-[11px] font-mono text-[#71717A]">
                      {saveLabel === 'saving' ? 'Menyimpan...' : saveLabel === 'saved' ? 'Tersimpan realtime' : 'Siap disunting'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateNote(activeNote.id, { pinned: !activeNote.pinned })}
                        aria-label={activeNote.pinned ? 'Lepas sematan' : 'Sematkan catatan'}
                        className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md border transition-colors cursor-pointer ${
                          activeNote.pinned
                            ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                            : 'border-[#27272A] text-[#A1A1AA] hover:text-[#FAFAFA]'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteNote(activeNote)}
                        aria-label="Hapus catatan"
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md border border-[#27272A] text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Judul catatan"
                    maxLength={BLUEPRINT_LIMITS.NOTE_TITLE_MAX}
                    className="w-full bg-transparent text-base font-semibold text-[#FAFAFA] placeholder:text-[#52525B] py-3 border-b border-[#27272A]/60 focus:outline-none"
                  />
                  <textarea
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    placeholder="Tulis isi catatan di sini..."
                    maxLength={BLUEPRINT_LIMITS.NOTE_CONTENT_MAX}
                    className="w-full flex-1 min-h-[240px] bg-transparent text-sm text-[#E4E4E7] placeholder:text-[#52525B] pt-3 resize-none leading-relaxed focus:outline-none"
                  />
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-[#71717A]">
                  Pilih atau buat catatan baru untuk mulai menulis.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right/Bottom: Daily Routines */}
        <section className="lg:col-span-5 border border-[#27272A] bg-[#111113] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#FAFAFA]">Rutinitas Harian</h2>
              <p className="text-xs text-[#A1A1AA] font-mono tabular-nums mt-0.5">
                {doneTodayCount}/{routines.length} selesai hari ini · {routineProgress}%
              </p>
            </div>
          </div>

          <div className="h-1.5 w-full bg-[#18181B] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FAFAFA] transition-all duration-200"
              style={{ width: `${routineProgress}%` }}
            />
          </div>

          <form onSubmit={handleAddRoutine} className="flex gap-2">
            <input
              type="text"
              value={routineInput}
              onChange={(e) => setRoutineInput(e.target.value)}
              placeholder="Tambah kebiasaan harian..."
              maxLength={BLUEPRINT_LIMITS.ROUTINE_TITLE_MAX}
              className="flex-1 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
            />
            <button
              type="submit"
              disabled={!routineInput.trim()}
              className="min-h-[40px] px-3 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              Tambah
            </button>
          </form>

          <div className="divide-y divide-[#27272A] border-t border-[#27272A]">
            {routines.length === 0 ? (
              <p className="py-4 text-xs text-[#71717A]">Belum ada daftar rutinitas harian.</p>
            ) : (
              routines.map((rtn) => {
                const doneToday = rtn.completedDates.includes(today);
                return (
                  <div
                    key={rtn.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleRoutineToday(rtn)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[40px] cursor-pointer"
                    >
                      <span
                        className={`h-5 w-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          doneToday
                            ? 'bg-[#FAFAFA] border-[#FAFAFA] text-[#09090B]'
                            : 'border-[#3F3F46] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className={`text-sm ${doneToday ? 'line-through text-[#71717A]' : 'text-[#FAFAFA]'}`}>
                          {rtn.title}
                        </p>
                        <p className="text-[11px] font-mono text-[#71717A] tabular-nums">
                          {rtn.completedDates.length} hari tercatat
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteRoutine(rtn)}
                      aria-label={`Hapus rutinitas ${rtn.title}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#71717A] hover:text-red-400 rounded-md shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
