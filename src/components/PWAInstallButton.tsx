import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 glass-input text-[#FAFAFA] hover:bg-white/[0.08] transition-colors rounded-lg font-medium whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[38px] px-3 text-xs' : 'w-full px-3 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 glass-input text-[#FAFAFA] hover:bg-white/[0.08] transition-colors rounded-lg font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'min-h-[38px] px-3 text-xs' : 'w-full px-3 py-2 text-xs'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm glass-modal rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">Pasang MonoDesk di Perangkat</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-[#D4D4D8] space-y-2 list-decimal pl-4 leading-relaxed">
                <li>Ketuk tombol <strong className="text-[#FAFAFA]">Share</strong> di bilah Safari.</li>
                <li>Gulir ke bawah dan pilih <strong className="text-[#FAFAFA]">Add to Home Screen</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-medium bg-[#FAFAFA] text-[#090A0F] rounded-lg cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
