import React from 'react';
import { Sparkles, X } from 'lucide-react';

interface GeminiConsentModalProps {
  open: boolean;
  onAccept: () => void;
  onCancel: () => void;
}

export const GeminiConsentModal: React.FC<GeminiConsentModalProps> = ({
  open,
  onAccept,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md glass-overlay-fade p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemini-consent-title"
    >
      <div className="w-full max-w-md glass-modal rounded-[14px] p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#FAFAFA] shrink-0" />
            <h3 id="gemini-consent-title" className="text-sm font-semibold text-[#FAFAFA]">
              Aktifkan Asisten Gemini
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup"
            className="p-1 text-[#8E8E93] hover:text-[#FAFAFA] rounded-md cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#8E8E93] leading-relaxed">
          Untuk menjalankan Daily Briefing, Text2Action, atau Chat AI, ringkasan jadwal, tugas,
          catatan, email, dan anggaran IDR Anda dikirim secara terenkripsi ke Gemini API.
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t glass-divider">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium btn-ghost rounded-lg cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="px-4 py-2 text-xs font-medium btn-primary rounded-lg cursor-pointer"
          >
            Setuju &amp; Lanjutkan
          </button>
        </div>
      </div>
    </div>
  );
};
