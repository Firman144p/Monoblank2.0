import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { SyncFailureInfo, SyncState } from '../types/workspace';

interface SyncBadgeProps {
  syncState: SyncState;
  pendingCount: number;
  isAuthenticated: boolean;
  syncError?: SyncFailureInfo | null;
  onRetrySync?: () => void;
}

function formatErrorTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const SyncBadge: React.FC<SyncBadgeProps> = ({
  syncState,
  pendingCount,
  isAuthenticated,
  syncError,
  onRetrySync,
}) => {
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!tooltipOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setTooltipOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [tooltipOpen]);

  const hasError = Boolean(syncError);

  const nativeTitle = syncError
    ? `${syncError.label}: ${syncError.detail}${syncError.path ? ` (${syncError.path})` : ''}`
    : syncState === 'offline'
      ? `Offline${pendingCount > 0 ? ` · ${pendingCount} perubahan dalam antrean lokal` : ''}`
      : syncState === 'syncing'
        ? `Sedang menyinkronkan${pendingCount > 0 ? ` (${pendingCount} antrean)` : '...'}`
        : isAuthenticated
          ? 'Tersinkron realtime dengan Cloud Firestore'
          : 'Tersimpan lokal (Mode Preview)';

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => {
        if (hasError || syncState === 'offline') setTooltipOpen(true);
      }}
      onMouseLeave={() => setTooltipOpen(false)}
    >
      {syncState === 'offline' ? (
        <button
          type="button"
          onClick={() => {
            if (hasError) {
              setTooltipOpen((v) => !v);
            } else {
              onRetrySync?.();
            }
          }}
          title={nativeTitle}
          aria-label={nativeTitle}
          aria-expanded={tooltipOpen}
          className="inline-flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {hasError ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CloudOff className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="font-mono tabular-nums">
            {hasError && syncError?.code === 'unauthorized'
              ? 'Sync Error'
              : 'Offline'}
            {pendingCount > 0 ? ` · ${pendingCount}` : ''}
          </span>
        </button>
      ) : syncState === 'syncing' ? (
        <div
          title={nativeTitle}
          className="inline-flex items-center gap-1.5 text-xs text-amber-300 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span className="font-mono tabular-nums">
            Syncing{pendingCount > 0 ? ` · ${pendingCount}` : ''}
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (hasError) {
              setTooltipOpen((v) => !v);
            } else {
              onRetrySync?.();
            }
          }}
          title={nativeTitle}
          aria-label={nativeTitle}
          className={`inline-flex items-center gap-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            hasError ? 'text-amber-300 hover:text-amber-200' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
          }`}
        >
          {hasError ? (
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          ) : (
            <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          )}
          <span>{hasError ? 'Sync Warning' : isAuthenticated ? 'Synced' : 'Synced (Lokal)'}</span>
        </button>
      )}

      {tooltipOpen && (hasError || syncState === 'offline') && (
        <div
          role="tooltip"
          className="absolute top-full left-0 mt-2 w-64 max-w-[calc(100vw-2rem)] p-3 rounded-lg border border-[#27272A] bg-[#111113] shadow-xl z-50 text-left space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-mono font-semibold text-red-400">
              {syncError ? syncError.label : 'Koneksi Offline'}
            </span>
            {syncError && (
              <span className="text-[10px] font-mono text-[#71717A] tabular-nums shrink-0">
                {formatErrorTime(syncError.timestamp)}
              </span>
            )}
          </div>

          <p className="text-[11px] text-[#D4D4D8] leading-relaxed break-words">
            {syncError
              ? syncError.detail
              : 'Perangkat sedang offline. Perubahan lokal akan otomatis disinkronkan saat kembali online.'}
          </p>

          {syncError?.path && (
            <p className="text-[10px] font-mono text-[#71717A] truncate" title={syncError.path}>
              Path: {syncError.path}
            </p>
          )}

          {pendingCount > 0 && (
            <p className="text-[11px] font-mono text-[#A1A1AA]">
              Antrean tertunda: {pendingCount} perubahan
            </p>
          )}

          {isAuthenticated && onRetrySync && (
            <button
              type="button"
              onClick={() => {
                setTooltipOpen(false);
                onRetrySync();
              }}
              className="w-full mt-1 py-1.5 px-2.5 inline-flex items-center justify-center gap-1.5 text-[11px] font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Coba Sinkronkan</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
