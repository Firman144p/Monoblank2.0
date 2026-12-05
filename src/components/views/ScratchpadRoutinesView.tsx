import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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

  // 30-day monochrome heatmap computed strictly from real routines.completedDates
  const heatmapDays = useMemo(() => {
    const totalRoutines = routines.length;
    const cells: Array<{
      iso: string;
      count: number;
      ratio: number;
      levelClass: string;
      isToday: boolean;
    }> = [];
    const base = new Date();
    for (let offset = 29; offset >= 0; offset -= 1) {
      const d = new Date(base);
      d.setDate(base.getDate() - offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${dayNum}`;
      const count = routines.filter((r) => r.completedDates.includes(iso)).length;
      const ratio = totalRoutines > 0 ? count / totalRoutines : 0;

      let levelClass = 'bg-white/[0.04] border-white/[0.07]';
      if (count > 0) {
        if (ratio >= 0.99) {
          levelClass = 'bg-white border-white shadow-[0_0_8px_rgba(255,255,255,0.45)]';
        } else if (ratio >= 0.67) {
          levelClass = 'bg-white/65 border-white/40';
        } else if (ratio >= 0.34) {
          levelClass = 'bg-white/35 border-white/25';
        } else {
          levelClass = 'bg-white/15 border-white/15';
        }
      }

      cells.push({
        iso,
        count,
        ratio,
        levelClass,
        isToday: iso === today,
      });
    }
    return cells;
  }, [routines, today]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b glass-divider">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#FAFAFA]">
            Scratchpad &amp; Rutinitas
          </h1>
          <p className="text-xs text-[#8E8E93] mt-0.5">
            Ruang catatan editorial bebas distraksi &amp; konsistensi kebiasaan 30 hari
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#8E8E93]">
          {notes.length} catatan · {doneTodayCount}/{routines.length} rutinitas
        </span>
      </div>

      {/* Split-View 2 Columns: 7 cols Scratchpad | 5 cols Habits & 30-day Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Distraction-Free Editorial Scratchpad */}
        <section className="lg:col-span-7 space-y-5">
          <form onSubmit={handleQuickCapture} className="flex gap-2.5">
            <input
              type="text"
              value={quickCaptureText}
              onChange={(e) => setQuickCaptureText(e.target.value)}
              placeholder="Tangkap catatan lalu Enter..."
              className="flex-1 min-h-[42px] px-3.5 glass-input rounded-[12px] text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
            />
            <button
              type="submit"
              disabled={!quickCaptureText.trim()}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 text-xs btn-primary rounded-[12px] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Baru</span>
            </button>
          </form>

          <div className="bento-card grid grid-cols-1 md:grid-cols-12 overflow-hidden min-h-[440px]">
            {/* Note List */}
            <div className="md:col-span-5 border-b md:border-b-0 md:border-r glass-divider divide-y divide-white/[0.06] max-h-[480px] overflow-y-auto">
              {notes.length === 0 ? (
                <p className="p-5 text-xs text-[#8E8E93]">Belum ada catatan.</p>
              ) : (
                notes.map((n) => {
                  const selected = activeNote?.id === n.id;
                  return (
                    <div
                      key={n.id}
                      onClick={() => setSelectedNoteId(n.id)}
                      className={`p-4 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                          : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-[#FAFAFA] truncate">
                          {n.title || 'Tanpa judul'}
                        </p>
                        {n.pinned && <Pin className="w-3 h-3 text-[#FAFAFA] shrink-0 mt-1" />}
                      </div>
                      <p className="text-xs text-[#8E8E93] line-clamp-2 mt-1 leading-relaxed">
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

            {/* Active Editorial Editor */}
            <div className="md:col-span-7 p-6 flex flex-col">
              <AnimatePresence mode="wait" initial={false}>
                {activeNote ? (
                  <motion.div
                    key={activeNote.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-col flex-1"
                  >
                    <div className="flex items-center justify-between gap-2 pb-3.5 border-b glass-divider">
                      <span className="text-[11px] font-mono text-[#8E8E93]">
                        {saveLabel === 'saving'
                          ? 'Menyimpan...'
                          : saveLabel === 'saved'
                          ? 'Tersimpan'
                          : 'Editorial Mode'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateNote(activeNote.id, { pinned: !activeNote.pinned })}
                          aria-label={activeNote.pinned ? 'Lepas sematan' : 'Sematkan catatan'}
                          className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                            activeNote.pinned
                              ? 'bg-[#FAFAFA] text-[#050505] border-[#FAFAFA]'
                              : 'btn-ghost text-[#8E8E93] hover:text-[#FAFAFA]'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteNote(activeNote)}
                          aria-label="Hapus catatan"
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg btn-ghost text-[#8E8E93] hover:text-[#FAFAFA] cursor-pointer"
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
                      className="w-full bg-transparent text-lg font-semibold tracking-tight text-[#FAFAFA] placeholder:text-[#52525B] py-3.5 border-b glass-divider focus:outline-none"
                    />
                    <textarea
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      placeholder="Tulis isi catatan dengan nyaman di sini..."
                      maxLength={BLUEPRINT_LIMITS.NOTE_CONTENT_MAX}
                      className="w-full flex-1 min-h-[260px] bg-transparent text-sm text-[#FAFAFA]/90 placeholder:text-[#52525B] pt-4 resize-none leading-[1.75] focus:outline-none"
                    />
                  </motion.div>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-[#8E8E93]">
                    Pilih atau buat catatan.
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* Right: Habit & Routine Tracker with 30-Day Monochrome Heatmap */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bento-card p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Rutinitas &amp; Kebiasaan
              </h2>
              <p className="text-xs text-[#8E8E93] font-mono tabular-nums mt-0.5">
                {doneTodayCount}/{routines.length} hari ini · {routineProgress}%
              </p>
            </div>
          </div>

          {/* Today's progress bar */}
          <div className="h-1.5 w-full glass-well rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-white/80 to-white rounded-full shadow-[0_0_10px_rgba(255,255,255,0.45)] transition-[width] duration-300 ease-out"
              style={{ width: `${routineProgress}%` }}
            />
          </div>

          {/* 30-Day Frosted Glass Heatmap */}
          <div className="bento-card-nested p-4 space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#FAFAFA]">Heatmap 30 Hari</span>
              <div className="flex items-center gap-1 text-[#8E8E93] font-mono">
                <span>0%</span>
                <span className="w-2.5 h-2.5 rounded-[2px] bg-white/[0.04] border border-white/[0.08]" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-white/35" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-white/65" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-white" />
                <span>100%</span>
              </div>
            </div>

            <div className="grid grid-cols-10 gap-1.5" role="grid" aria-label="Heatmap rutinitas 30 hari">
              {heatmapDays.map((cell) => (
                <div
                  key={cell.iso}
                  title={`${cell.iso}: ${cell.count}/${routines.length} rutinitas`}
                  className={`aspect-square rounded-[3px] border transition-transform duration-150 hover:scale-125 ${cell.levelClass} ${
                    cell.isToday ? 'ring-1 ring-white/80 ring-offset-1 ring-offset-[#0D1017]' : ''
                  }`}
                />
              ))}
            </div>
          </div>

          <form onSubmit={handleAddRoutine} className="flex gap-2">
            <input
              type="text"
              value={routineInput}
              onChange={(e) => setRoutineInput(e.target.value)}
              placeholder="Tambah rutinitas..."
              maxLength={BLUEPRINT_LIMITS.ROUTINE_TITLE_MAX}
              className="flex-1 min-h-[40px] px-3 glass-input rounded-lg text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
            />
            <button
              type="submit"
              disabled={!routineInput.trim()}
              className="min-h-[40px] px-3.5 text-xs btn-primary rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
            >
              Tambah
            </button>
          </form>

          <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {routines.length === 0 ? (
              <p className="py-5 text-xs text-[#8E8E93]">Belum ada rutinitas.</p>
            ) : (
              <AnimatePresence initial={false}>
                {routines.map((rtn) => {
                  const doneToday = rtn.completedDates.includes(today);
                  return (
                    <motion.div
                      key={rtn.id}
                      layout="position"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleRoutineToday(rtn)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[38px] cursor-pointer"
                      >
                        <motion.span
                          animate={{ scale: doneToday ? [0.85, 1.08, 1] : 1 }}
                          transition={{ duration: 0.2 }}
                          className={`h-5 w-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-all ${
                            doneToday
                              ? 'bg-white border-white text-[#06070B] shadow-[0_0_10px_rgba(255,255,255,0.3)]'
                              : 'glass-well border-white/[0.16] text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </motion.span>
                        <div className="min-w-0 flex items-baseline justify-between gap-2 flex-1">
                          <p className={`text-sm truncate transition-colors ${doneToday ? 'line-through text-[#52525B]' : 'text-[#FAFAFA]'}`}>
                            {rtn.title}
                          </p>
                          <span className="text-[11px] font-mono text-[#8E8E93] tabular-nums shrink-0">
                            {rtn.completedDates.length}x
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteRoutine(rtn)}
                        aria-label={`Hapus rutinitas ${rtn.title}`}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#52525B] hover:text-[#FAFAFA] rounded-lg shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </motion.section>
      </div>
    </div>
  );
};
