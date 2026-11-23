import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CalendarEventItem } from '../types/workspace';
import { getTodayISO } from '../utils/formatters';

interface EditEventModalProps {
  event: CalendarEventItem | null;
  onClose: () => void;
  onProceedToConfirm: (payload: {
    event: CalendarEventItem;
    summary: string;
    date: string;
    startTime: string;
    endTime: string;
    description: string;
  }) => void;
}

export const EditEventModal: React.FC<EditEventModalProps> = ({
  event,
  onClose,
  onProceedToConfirm,
}) => {
  const [summary, setSummary] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!event) return;
    setSummary(event.summary);
    setDate(event.start.slice(0, 10) || getTodayISO());
    setStartTime(event.start.includes('T') ? event.start.slice(11, 16) : '09:00');
    setEndTime(event.end.includes('T') ? event.end.slice(11, 16) : '10:00');
    setDescription(event.description || '');
  }, [event]);

  if (!event) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    onProceedToConfirm({
      event,
      summary: summary.trim(),
      date,
      startTime,
      endTime,
      description: description.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ubah Jadwal Calendar"
    >
      <div className="w-full max-w-md border border-[#27272A] bg-[#111113] rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#FAFAFA]">Ubah Event Calendar</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1">Judul Event</label>
            <input
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA]"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[40px] px-2 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1">Mulai</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[40px] px-2 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1">Selesai</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full min-h-[40px] px-2 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#A1A1AA] mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#27272A]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-[#A1A1AA] border border-[#27272A] rounded-md cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#09090B] rounded-md cursor-pointer"
            >
              Lanjutkan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
