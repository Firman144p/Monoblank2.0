import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ProjectPriority, TransactionType } from '../types/workspace';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  getTodayISO,
} from '../utils/formatters';

type QuickAddTab = 'task' | 'event' | 'note' | 'project' | 'finance';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  onAddTask: (data: { title: string; due?: string; notes?: string }) => Promise<void>;
  onAddEvent: (data: { summary: string; date: string; startTime: string; endTime: string; description?: string }) => Promise<void>;
  onAddNote: (data: { title: string; content: string }) => Promise<void>;
  onAddProject: (data: { title: string; description: string; priority: ProjectPriority; dueDate: string }) => Promise<void>;
  onAddTransaction: (data: { type: TransactionType; amount: number; category: string; note: string; date: string }) => Promise<void>;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  open,
  onClose,
  onAddTask,
  onAddEvent,
  onAddNote,
  onAddProject,
  onAddTransaction,
}) => {
  const today = getTodayISO();
  const [tab, setTab] = useState<QuickAddTab>('task');
  const [saving, setSaving] = useState(false);

  // Task / Event / Note / Project states
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [priority, setPriority] = useState<ProjectPriority>('medium');

  // Finance states
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(DEFAULT_EXPENSE_CATEGORIES[0]);

  if (!open) return null;

  const resetAndClose = () => {
    setTitle('');
    setDetails('');
    setAmount('');
    setDate(today);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (tab === 'task') {
        if (!title.trim()) return;
        await onAddTask({ title: title.trim(), due: date, notes: details.trim() || undefined });
      } else if (tab === 'event') {
        if (!title.trim()) return;
        await onAddEvent({
          summary: title.trim(),
          date,
          startTime,
          endTime,
          description: details.trim() || undefined,
        });
      } else if (tab === 'note') {
        if (!title.trim() && !details.trim()) return;
        await onAddNote({
          title: title.trim() || 'Catatan Cepat',
          content: details.trim(),
        });
      } else if (tab === 'project') {
        if (!title.trim()) return;
        await onAddProject({
          title: title.trim(),
          description: details.trim(),
          priority,
          dueDate: date,
        });
      } else if (tab === 'finance') {
        const numericAmount = Number(amount);
        if (!numericAmount || numericAmount <= 0) return;
        await onAddTransaction({
          type: txType,
          amount: numericAmount,
          category,
          note: details.trim(),
          date,
        });
      }
      resetAndClose();
    } finally {
      setSaving(false);
    }
  };

  const categories = txType === 'expense' ? DEFAULT_EXPENSE_CATEGORIES : DEFAULT_INCOME_CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tambah Cepat MonoDesk"
    >
      <div className="w-full sm:max-w-lg border-t sm:border border-[#27272A] bg-[#111113] rounded-t-2xl sm:rounded-lg p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#FAFAFA]">Aksi Cepat</h2>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Tutup"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#09090B] border border-[#27272A] rounded-md overflow-x-auto">
          {(
            [
              ['task', 'Task'],
              ['event', 'Jadwal'],
              ['note', 'Catatan'],
              ['project', 'Proyek'],
              ['finance', 'Keuangan'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex-1 min-h-[36px] px-2.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === key
                  ? 'bg-[#FAFAFA] text-[#09090B]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {tab === 'finance' ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    setCategory(DEFAULT_EXPENSE_CATEGORIES[0]);
                  }}
                  className={`min-h-[40px] text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    txType === 'expense'
                      ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                      : 'bg-[#09090B] text-[#A1A1AA] border-[#27272A]'
                  }`}
                >
                  Pengeluaran
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setCategory(DEFAULT_INCOME_CATEGORIES[0]);
                  }}
                  className={`min-h-[40px] text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    txType === 'income'
                      ? 'bg-[#FAFAFA] text-[#09090B] border-[#FAFAFA]'
                      : 'bg-[#09090B] text-[#A1A1AA] border-[#27272A]'
                  }`}
                >
                  Pemasukan
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#A1A1AA] mb-1">Nominal (IDR)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="50000"
                    className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm font-mono tabular-nums text-[#FAFAFA] placeholder:text-[#52525B]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A1A1AA] mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA]"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#A1A1AA] mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm font-mono text-[#FAFAFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#A1A1AA] mb-1">Catatan singkat</label>
                  <input
                    type="text"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Contoh: Makan siang"
                    className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">
                  {tab === 'note' ? 'Judul catatan' : tab === 'event' ? 'Nama jadwal' : tab === 'project' ? 'Nama proyek / tugas besar' : 'Nama tugas'}
                </label>
                <input
                  type="text"
                  required={tab !== 'note'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={tab === 'note' ? 'Judul singkat...' : 'Tulis judul...'}
                  className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
                />
              </div>

              {(tab === 'task' || tab === 'event' || tab === 'project') && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#A1A1AA] mb-1">Tanggal</label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm font-mono text-[#FAFAFA]"
                    />
                  </div>
                  {tab === 'event' && (
                    <>
                      <div>
                        <label className="block text-xs text-[#A1A1AA] mb-1">Mulai</label>
                        <input
                          type="time"
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm font-mono text-[#FAFAFA]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#A1A1AA] mb-1">Selesai</label>
                        <input
                          type="time"
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm font-mono text-[#FAFAFA]"
                        />
                      </div>
                    </>
                  )}
                  {tab === 'project' && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-[#A1A1AA] mb-1">Prioritas</label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as ProjectPriority)}
                        className="w-full min-h-[42px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA]"
                      >
                        <option value="low">Rendah</option>
                        <option value="medium">Sedang</option>
                        <option value="high">Tinggi</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">
                  {tab === 'note' ? 'Isi catatan' : 'Catatan / deskripsi (opsional)'}
                </label>
                <textarea
                  rows={tab === 'note' ? 4 : 2}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Tulis detail di sini..."
                  className="w-full p-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetAndClose}
              className="px-4 py-2 text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] border border-[#27272A] rounded-md cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
