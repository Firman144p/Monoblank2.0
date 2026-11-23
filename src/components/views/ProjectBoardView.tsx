import React, { useState } from 'react';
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

const COLUMNS: Array<{ status: ProjectStatus; label: string }> = [
  { status: 'todo', label: 'To Do' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'done', label: 'Done' },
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
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<ProjectPriority>('medium');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [submitting, setSubmitting] = useState(false);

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
      <div
        key={item.id}
        className="border border-[#27272A] bg-[#09090B] rounded-md p-3.5 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-[#FAFAFA] leading-snug">{item.title}</p>
          <button
            type="button"
            onClick={() => onRequestDeleteProject(item)}
            aria-label={`Hapus ${item.title}`}
            className="min-h-[30px] min-w-[30px] flex items-center justify-center text-[#71717A] hover:text-red-400 rounded shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {item.description && (
          <p className="text-xs text-[#A1A1AA] leading-relaxed">{item.description}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
          <span
            className={
              item.priority === 'high'
                ? 'text-[#FAFAFA] font-medium'
                : item.priority === 'medium'
                ? 'text-[#A1A1AA]'
                : 'text-[#71717A]'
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

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#27272A]">
          {prevCol ? (
            <button
              type="button"
              onClick={() => onMoveProjectStatus(item, prevCol.status)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A] rounded cursor-pointer"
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
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-[#18181B] text-[#FAFAFA] hover:bg-[#27272A] border border-[#27272A] rounded cursor-pointer"
            >
              <span>{nextCol.label}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            Mini Project Board
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Pantau tugas besar & proyek pribadi dalam tiga status ringkas
          </p>
        </div>
        <span className="text-xs font-mono text-[#A1A1AA] tabular-nums">
          {projects.length} item proyek
        </span>
      </div>

      {/* Add Project Form */}
      <form
        onSubmit={handleSubmit}
        className="border border-[#27272A] bg-[#111113] rounded-lg p-4 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.PROJECT_TITLE_MAX}
            placeholder="Tambah proyek atau tugas besar..."
            className="md:col-span-6 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as ProjectPriority)}
            className="md:col-span-3 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-xs text-[#FAFAFA]"
          >
            <option value="low">Prioritas: Rendah</option>
            <option value="medium">Prioritas: Sedang</option>
            <option value="high">Prioritas: Tinggi</option>
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="md:col-span-3 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.PROJECT_DESC_MAX}
            placeholder="Ringkasan target atau catatan singkat (opsional)"
            className="flex-1 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <button
            type="submit"
            disabled={submitting || !title.trim()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah ke Board</span>
          </button>
        </div>
      </form>

      {/* Mobile Column Switcher */}
      <div className="md:hidden grid grid-cols-3 gap-1 p-1 bg-[#111113] border border-[#27272A] rounded-md">
        {COLUMNS.map((col) => {
          const count = projects.filter((p) => p.status === col.status).length;
          return (
            <button
              key={col.status}
              type="button"
              onClick={() => setMobileColumn(col.status)}
              className={`min-h-[38px] px-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                mobileColumn === col.status
                  ? 'bg-[#FAFAFA] text-[#09090B]'
                  : 'text-[#A1A1AA]'
              }`}
            >
              {col.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Board Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {COLUMNS.map((col) => {
          const colItems = projects.filter((p) => p.status === col.status);
          const hiddenOnMobile = mobileColumn !== col.status ? 'hidden md:block' : 'block';
          return (
            <div
              key={col.status}
              className={`${hiddenOnMobile} border border-[#27272A] bg-[#111113] rounded-lg p-4 space-y-3`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#27272A]">
                <h2 className="text-xs font-semibold text-[#FAFAFA]">{col.label}</h2>
                <span className="text-xs font-mono text-[#71717A] tabular-nums">{colItems.length}</span>
              </div>
              {colItems.length === 0 ? (
                <p className="text-xs text-[#71717A] py-4">Tidak ada item di kolom {col.label}.</p>
              ) : (
                <div className="space-y-2.5">{colItems.map(renderCard)}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
