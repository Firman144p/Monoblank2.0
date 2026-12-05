import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  FolderKanban,
  NotebookPen,
  Plus,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppSection,
  CalendarEventItem,
  FinanceTransaction,
  GoogleTaskItem,
  WorkspaceNote,
  WorkspaceProject,
} from '../types/workspace';
import { formatIDR, formatTimeRange } from '../utils/formatters';

interface CommandSearchModalProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
  onNavigate: (section: AppSection) => void;
  onOpenQuickAdd: () => void;
  events: CalendarEventItem[];
  tasks: GoogleTaskItem[];
  notes: WorkspaceNote[];
  projects: WorkspaceProject[];
  transactions: FinanceTransaction[];
}

interface SearchHit {
  id: string;
  section: AppSection;
  kindLabel: string;
  title: string;
  meta: string;
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  open,
  initialQuery = '',
  onClose,
  onNavigate,
  onOpenQuickAdd,
  events,
  tasks,
  notes,
  projects,
  transactions,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const hits: SearchHit[] = [];

    for (const t of tasks) {
      if (!q || t.title.toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q)) {
        hits.push({
          id: `t-${t.id}`,
          section: 'today',
          kindLabel: 'Tugas',
          title: t.title,
          meta: t.due || (t.status === 'completed' ? 'Selesai' : 'Aktif'),
        });
      }
    }

    for (const ev of events) {
      if (!q || ev.summary.toLowerCase().includes(q) || (ev.location || '').toLowerCase().includes(q)) {
        hits.push({
          id: `e-${ev.id}`,
          section: 'today',
          kindLabel: 'Jadwal',
          title: ev.summary,
          meta: formatTimeRange(ev.start, ev.end, ev.allDay),
        });
      }
    }

    for (const n of notes) {
      if (!q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)) {
        hits.push({
          id: `n-${n.id}`,
          section: 'notes',
          kindLabel: 'Catatan',
          title: n.title || 'Tanpa judul',
          meta: n.content.slice(0, 48) || 'Catatan',
        });
      }
    }

    for (const p of projects) {
      if (!q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) {
        hits.push({
          id: `p-${p.id}`,
          section: 'projects',
          kindLabel: 'Proyek',
          title: p.title,
          meta: p.status === 'done' ? 'Done' : p.status === 'in_progress' ? 'In Progress' : 'To Do',
        });
      }
    }

    for (const tx of transactions) {
      if (!q || tx.category.toLowerCase().includes(q) || tx.note.toLowerCase().includes(q)) {
        hits.push({
          id: `x-${tx.id}`,
          section: 'finance',
          kindLabel: 'Keuangan',
          title: tx.note || tx.category,
          meta: `${tx.type === 'income' ? '+' : '-'}${formatIDR(tx.amount)}`,
        });
      }
    }

    return hits.slice(0, 12);
  }, [query, tasks, events, notes, projects, transactions]);

  if (!open) return null;

  const quickNavs: Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'today', label: 'Today Hub', icon: CheckSquare },
    { id: 'google', label: 'Google Workspace', icon: Calendar },
    { id: 'notes', label: 'Scratchpad & Rutinitas', icon: NotebookPen },
    { id: 'projects', label: 'Project Board', icon: FolderKanban },
    { id: 'finance', label: 'Keuangan IDR', icon: Wallet },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-md glass-overlay-fade p-4 pt-[12vh]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Cepat MonoDesk"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl glass-modal rounded-[14px] overflow-hidden"
      >
        {/* Search Header */}
        <div className="px-5 py-3.5 border-b glass-divider flex items-center gap-3">
          <Search className="w-4 h-4 text-[#8E8E93] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari tugas, jadwal, catatan, proyek, atau transaksi..."
            className="flex-1 bg-transparent text-sm text-[#FAFAFA] placeholder:text-[#52525B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian"
            className="p-1 text-[#8E8E93] hover:text-[#FAFAFA] rounded-md cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Nav & Results */}
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-white/[0.07]">
          {!query.trim() && (
            <div className="p-3">
              <div className="px-2 py-1.5 flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#8E8E93]">Navigasi Cepat</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenQuickAdd();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] btn-primary rounded-md cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Aksi Cepat</span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1.5">
                {quickNavs.map((nav) => {
                  const Icon = nav.icon;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => {
                        onNavigate(nav.id);
                        onClose();
                      }}
                      className="px-3 py-2 flex items-center gap-2 text-xs text-[#FAFAFA] bento-card-nested glass-interactive text-left cursor-pointer"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" />
                      <span className="truncate">{nav.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="p-3">
            <p className="px-2 py-1.5 text-[11px] font-medium text-[#8E8E93]">
              {query.trim() ? `Hasil (${results.length})` : 'Item Terbaru'}
            </p>
            {results.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-[#8E8E93]">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;.
              </p>
            ) : (
              <div className="space-y-0.5">
                {results.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      onNavigate(hit.section);
                      onClose();
                    }}
                    className="w-full px-3 py-2 flex items-center justify-between gap-3 rounded-lg hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span className="text-[11px] font-mono text-[#52525B] w-16 shrink-0">
                        {hit.kindLabel}
                      </span>
                      <span className="text-xs font-medium text-[#FAFAFA] truncate">
                        {hit.title}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#8E8E93] tabular-nums shrink-0 max-w-[140px] truncate">
                      {hit.meta}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
