import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import { ProjectPriority, ProjectStatus, WorkspaceProject } from '../../types/workspace';
import { BLUEPRINT_LIMITS, getTodayISO } from '../../utils/formatters';

interface ProjectBoardViewProps {
  projects: WorkspaceProject[];
  onCreateProject: (data: {
    title: string;
    description: string;
    priority: ProjectPriority;
    dueDate: string;
  }) => Promise<void>;
  onMoveProjectStatus: (project: WorkspaceProject, nextStatus: ProjectStatus) => Promise<void>;
  onRequestDeleteProject: (project: WorkspaceProject) => void;
}

type PriorityFilter = 'all' | ProjectPriority;

const COLUMNS: Array<{ status: ProjectStatus; label: string; dotClass: string }> = [
  { status: 'todo', label: 'To Do', dotClass: 'bg-[#52525B]' },
  { status: 'in_progress', label: 'In Progress', dotClass: 'bg-[#8E8E93]' },
  { status: 'done', label: 'Done', dotClass: 'bg-[#FAFAFA]' },
];

const PRIORITY_LABEL: Record<ProjectPriority, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
};

export const ProjectBoardView: React.FC<ProjectBoardViewProps> = ({
  projects,
  onCreateProject,
  onMoveProjectStatus,
  onRequestDeleteProject,
}) => {
  const [mobileColumn, setMobileColumn] = useState<ProjectStatus>('todo');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<ProjectPriority>('medium');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [submitting, setSubmitting] = useState(false);

  const filteredProjects = useMemo(() => {
    if (priorityFilter === 'all') return projects;
    return projects.filter((p) => p.priority === priorityFilter);
  }, [projects, priorityFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreateProject({
        title: title.trim().slice(0, BLUEPRINT_LIMITS.PROJECT_TITLE_MAX),
        description: description.trim().slice(0, BLUEPRINT_LIMITS.PROJECT_DESC_MAX),
        priority,
        dueDate,
      });
      setTitle('');
      setDescription('');
    } finally {
      setSubmitting(false);
    }
  };

  const renderCard = (item: WorkspaceProject) => {
    const idx = COLUMNS.findIndex((c) => c.status === item.status);
    const prevCol = idx > 0 ? COLUMNS[idx - 1] : null;
    const nextCol = idx < COLUMNS.length - 1 ? COLUMNS[idx + 1] : null;

    return (
      <motion.div
        key={item.id}
        layout="position"
        initial={{ opacity: 0, y: 8, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="bento-card-nested glass-interactive p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-[#FAFAFA] leading-snug">{item.title}</p>
          <button
            type="button"
            onClick={() => onRequestDeleteProject(item)}
            aria-label={`Hapus ${item.title}`}
            className="min-h-[28px] min-w-[28px] flex items-center justify-center text-[#52525B] hover:text-[#FAFAFA] rounded-md shrink-0 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {item.description && (
          <p className="text-xs text-[#8E8E93] leading-relaxed">{item.description}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8E8E93]">
          <span
            className={
              item.priority === 'high'
                ? 'text-[#FAFAFA] font-medium'
                : item.priority === 'medium'
                ? 'text-[#8E8E93]'
                : 'text-[#52525B]'
            }
          >
            Prioritas {PRIORITY_LABEL[item.priority]}
          </span>
          {item.dueDate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{item.dueDate}</span>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2.5 border-t glass-divider">
          {prevCol ? (
            <button
              type="button"
              onClick={() => onMoveProjectStatus(item, prevCol.status)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-[#8E8E93] hover:text-[#FAFAFA] btn-ghost rounded-md cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>{prevCol.label}</span>
            </button>
          ) : (
            <span />
          )}

          {nextCol && (
            <button
              type="button"
              onClick={() => onMoveProjectStatus(item, nextCol.status)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] btn-ghost rounded-md cursor-pointer"
            >
              <span>{nextCol.label}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header + Segmented Filter Control */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b glass-divider">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#FAFAFA]">
            Project Board
          </h1>
          <p className="text-xs text-[#8E8E93] mt-0.5 font-mono tabular-nums">
            {filteredProjects.length} proyek ditampilkan
          </p>
        </div>

        {/* Segmented Category / Priority Filter */}
        <div
          className="inline-flex items-center p-1 glass-well rounded-lg"
          role="group"
          aria-label="Filter prioritas proyek"
        >
          {(
            [
              ['all', 'Semua'],
              ['high', 'Tinggi'],
              ['medium', 'Sedang'],
              ['low', 'Rendah'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPriorityFilter(key)}
              className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                priorityFilter === key
                  ? 'text-[#FAFAFA]'
                  : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              {priorityFilter === key && (
                <motion.span
                  layoutId="project-priority-pill"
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

      {/* Add Project Form */}
      <form
        onSubmit={handleSubmit}
        className="bento-card p-6 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.PROJECT_TITLE_MAX}
            placeholder="Tambah proyek atau inisiatif baru..."
            className="md:col-span-6 min-h-[40px] px-3.5 glass-input rounded-lg text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as ProjectPriority)}
            className="md:col-span-3 min-h-[40px] px-3 glass-input rounded-lg text-xs text-[#FAFAFA]"
          >
            <option value="low">Prioritas: Rendah</option>
            <option value="medium">Prioritas: Sedang</option>
            <option value="high">Prioritas: Tinggi</option>
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="md:col-span-3 min-h-[40px] px-3 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.PROJECT_DESC_MAX}
            placeholder="Ringkasan target atau catatan singkat (opsional)"
            className="flex-1 min-h-[40px] px-3.5 glass-input rounded-lg text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <button
            type="submit"
            disabled={submitting || !title.trim()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs btn-primary rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah ke Board</span>
          </button>
        </div>
      </form>

      {/* Mobile Column Switcher */}
      <div className="md:hidden grid grid-cols-3 gap-1 p-1 glass-well rounded-lg">
        {COLUMNS.map((col) => {
          const count = filteredProjects.filter((p) => p.status === col.status).length;
          return (
            <button
              key={col.status}
              type="button"
              onClick={() => setMobileColumn(col.status)}
              className={`min-h-[38px] px-2 text-xs font-medium rounded-md transition-all cursor-pointer ${
                mobileColumn === col.status
                  ? 'glass-pill-active'
                  : 'text-[#8E8E93] border border-transparent'
              }`}
            >
              {col.label} ({count})
            </button>
          );
        })}
      </div>

      {/* 3-Column Glass Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
        {COLUMNS.map((col) => {
          const colItems = filteredProjects.filter((p) => p.status === col.status);
          const hiddenOnMobile = mobileColumn !== col.status ? 'hidden md:block' : 'block';
          return (
            <div
              key={col.status}
              className={`${hiddenOnMobile} bento-card p-5 space-y-3.5`}
            >
              <div className="flex items-center justify-between pb-3 border-b glass-divider">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-xs ${col.dotClass}`} aria-hidden="true" />
                  <h2 className="text-xs font-semibold tracking-tight text-[#FAFAFA]">
                    {col.label}
                  </h2>
                </div>
                <span className="text-xs font-mono text-[#8E8E93] tabular-nums">
                  {colItems.length}
                </span>
              </div>
              {colItems.length === 0 ? (
                <p className="text-xs text-[#52525B] py-6 text-center">Kosong</p>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {colItems.map(renderCard)}
                  </AnimatePresence>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
