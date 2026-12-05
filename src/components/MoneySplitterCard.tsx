import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Landmark, PiggyBank, RotateCcw, Split, Target, Wallet } from 'lucide-react';
import { formatCompactIDR, formatIDR } from '../utils/formatters';
import {
  AccountAmounts,
  AccountPercentages,
  calculateManualSplit,
  calculatePercentageSplit,
  clampAmount,
  clampPercentage,
  DEFAULT_SPLITTER_STATE,
  loadSplitterState,
  normalizePercentagesTo100,
  PersistedSplitterState,
  saveSplitterState,
  SPLITTER_ACCOUNTS,
  SPLITTER_PRESETS,
  SplitterAccountId,
  SplitterMode,
} from '../utils/moneySplitter';

const QUICK_AMOUNTS = [100_000, 300_000, 500_000, 1_000_000] as const;

const ACCOUNT_VISUALS: Record<
  SplitterAccountId,
  {
    icon: React.ComponentType<{ className?: string }>;
    barClass: string;
    dotClass: string;
    pctTextClass: string;
  }
> = {
  dana: {
    icon: Wallet,
    barClass: 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)]',
    dotClass: 'bg-white',
    pctTextClass: 'text-[#FAFAFA]',
  },
  livin: {
    icon: Landmark,
    barClass: 'bg-white/60',
    dotClass: 'bg-white/60',
    pctTextClass: 'text-[#FAFAFA]/80',
  },
  seabank: {
    icon: PiggyBank,
    barClass: 'bg-white/30',
    dotClass: 'bg-white/35',
    pctTextClass: 'text-[#8E8E93]',
  },
};

async function copyRawNominal(value: number): Promise<boolean> {
  const raw = String(Math.max(0, Math.round(value)));
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(raw);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = raw;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }
  return false;
}

interface MoneySplitterCardProps {
  onRecordSplitToSavings?: (amounts: AccountAmounts) => void;
}

export const MoneySplitterCard: React.FC<MoneySplitterCardProps> = ({
  onRecordSplitToSavings,
}) => {
  const [state, setState] = useState<PersistedSplitterState>(() => loadSplitterState());
  const [copiedId, setCopiedId] = useState<SplitterAccountId | null>(null);
  const [copyErrorId, setCopyErrorId] = useState<SplitterAccountId | null>(null);
  const [recordedToSavings, setRecordedToSavings] = useState(false);

  useEffect(() => {
    saveSplitterState(state);
  }, [state]);

  const percentageResult = useMemo(
    () => calculatePercentageSplit(state.incomingAmount, state.percentages),
    [state.incomingAmount, state.percentages]
  );

  const manualResult = useMemo(
    () => calculateManualSplit(state.incomingAmount, state.manualAmounts),
    [state.incomingAmount, state.manualAmounts]
  );

  const activeAmounts: AccountAmounts =
    state.mode === 'percentage' ? percentageResult.amounts : manualResult.amounts;

  const activePercentages: AccountPercentages =
    state.mode === 'percentage' ? state.percentages : manualResult.impliedPercentages;

  const allocatedTotal =
    state.mode === 'percentage' ? percentageResult.allocatedTotal : manualResult.allocatedTotal;

  const remainingAmount =
    state.mode === 'percentage'
      ? percentageResult.remainingAmount
      : manualResult.remainingAmount;

  const handleModeSwitch = (nextMode: SplitterMode) => {
    setState((prev) => {
      if (nextMode === prev.mode) return prev;
      if (nextMode === 'manual') {
        const synced = calculatePercentageSplit(prev.incomingAmount, prev.percentages);
        return {
          ...prev,
          mode: 'manual',
          manualAmounts: synced.amounts,
        };
      }
      return {
        ...prev,
        mode: 'percentage',
      };
    });
  };

  const handleIncomingChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    const numeric = cleaned === '' ? 0 : clampAmount(Number(cleaned));
    setState((prev) => ({
      ...prev,
      incomingAmount: numeric,
    }));
  };

  const handlePercentageChange = (id: SplitterAccountId, raw: string) => {
    const parsed = raw === '' ? 0 : clampPercentage(Number(raw));
    setState((prev) => ({
      ...prev,
      percentages: {
        ...prev.percentages,
        [id]: parsed,
      },
    }));
  };

  const handleManualAmountChange = (id: SplitterAccountId, raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    const numeric = cleaned === '' ? 0 : clampAmount(Number(cleaned));
    setState((prev) => ({
      ...prev,
      manualAmounts: {
        ...prev.manualAmounts,
        [id]: numeric,
      },
    }));
  };

  const handleApplyPreset = (percentages: AccountPercentages) => {
    setState((prev) => ({
      ...prev,
      mode: 'percentage',
      percentages: { ...percentages },
    }));
  };

  const handleNormalizeTo100 = () => {
    setState((prev) => ({
      ...prev,
      percentages: normalizePercentagesTo100(prev.percentages),
    }));
  };

  const handleSyncManualFromPercentage = () => {
    setState((prev) => ({
      ...prev,
      manualAmounts: calculatePercentageSplit(prev.incomingAmount, prev.percentages).amounts,
    }));
  };

  const handleReset = () => {
    setState(DEFAULT_SPLITTER_STATE);
  };

  const handleCopyNominal = async (id: SplitterAccountId, value: number) => {
    const ok = await copyRawNominal(value);
    if (ok) {
      setCopyErrorId(null);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } else {
      setCopyErrorId(id);
      window.setTimeout(() => {
        setCopyErrorId((prev) => (prev === id ? null : prev));
      }, 2200);
    }
  };

  const isPresetMatch = (preset: AccountPercentages) =>
    state.mode === 'percentage' &&
    Math.abs(state.percentages.dana - preset.dana) < 0.05 &&
    Math.abs(state.percentages.livin - preset.livin) < 0.05 &&
    Math.abs(state.percentages.seabank - preset.seabank) < 0.05;

  const ratioDenominator = Math.max(
    1,
    activePercentages.dana + activePercentages.livin + activePercentages.seabank
  );

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Pembagi Dana 3 Rekening"
      className="bento-card p-6 space-y-5"
    >
      {/* Header & Mode Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b glass-divider">
        <div className="flex items-center gap-2.5">
          <Split className="w-4 h-4 text-[#FAFAFA] shrink-0" />
          <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
            Money Splitter
          </h2>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex p-1 glass-well rounded-lg">
            <button
              type="button"
              onClick={() => handleModeSwitch('percentage')}
              className={`relative min-h-[32px] px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                state.mode === 'percentage'
                  ? 'text-[#FAFAFA]'
                  : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              {state.mode === 'percentage' && (
                <motion.span
                  layoutId="splitter-mode-pill"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  className="absolute inset-0 glass-pill-active rounded-md pointer-events-none"
                />
              )}
              <span className="relative z-10">Persentase</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('manual')}
              className={`relative min-h-[32px] px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                state.mode === 'manual'
                  ? 'text-[#FAFAFA]'
                  : 'text-[#8E8E93] hover:text-[#FAFAFA]'
              }`}
            >
              {state.mode === 'manual' && (
                <motion.span
                  layoutId="splitter-mode-pill"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  className="absolute inset-0 glass-pill-active rounded-md pointer-events-none"
                />
              )}
              <span className="relative z-10">Manual</span>
            </button>
          </div>
          <button
            type="button"
            onClick={handleReset}
            title="Reset pengaturan"
            aria-label="Reset kalkulator pembagi dana"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center btn-ghost rounded-lg text-[#8E8E93] hover:text-[#FAFAFA] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Incoming Amount & Presets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
        <div className="lg:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="splitter-incoming-amount"
              className="text-xs font-medium text-[#8E8E93]"
            >
              Uang Masuk
            </label>
            <span className="text-xs font-mono tabular-nums text-[#8E8E93]">
              {formatIDR(state.incomingAmount)}
            </span>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[#52525B]">
              Rp
            </span>
            <input
              id="splitter-incoming-amount"
              type="text"
              inputMode="numeric"
              value={state.incomingAmount === 0 ? '' : String(state.incomingAmount)}
              onChange={(e) => handleIncomingChange(e.target.value)}
              placeholder="300000"
              className="w-full min-h-[46px] pl-10 pr-3.5 glass-input rounded-xl text-xl font-mono font-semibold tabular-nums text-[#FAFAFA] placeholder:text-[#52525B]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_AMOUNTS.map((presetAmt) => {
              const selected = state.incomingAmount === presetAmt;
              return (
                <button
                  key={presetAmt}
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      incomingAmount: presetAmt,
                    }))
                  }
                  className={`px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-md transition-all cursor-pointer ${
                    selected
                      ? 'btn-primary'
                      : 'glass-chip text-[#8E8E93] hover:text-[#FAFAFA]'
                  }`}
                >
                  {formatCompactIDR(presetAmt)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#8E8E93]">
              {state.mode === 'percentage' ? 'Preset Rasio' : 'Rasio Otomatis'}
            </span>
            {state.mode === 'percentage' ? (
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span
                  className={
                    percentageResult.isExact100 ? 'text-[#FAFAFA]' : 'text-[#8E8E93]'
                  }
                >
                  {percentageResult.totalPercentage}%
                </span>
                {!percentageResult.isExact100 && (
                  <button
                    type="button"
                    onClick={handleNormalizeTo100}
                    className="font-sans text-[11px] underline underline-offset-4 text-[#FAFAFA] hover:text-[#8E8E93] cursor-pointer"
                  >
                    Jadikan 100%
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSyncManualFromPercentage}
                className="text-[11px] underline underline-offset-4 text-[#8E8E93] hover:text-[#FAFAFA] cursor-pointer"
              >
                Pakai rasio {state.percentages.dana}/{state.percentages.livin}/
                {state.percentages.seabank}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SPLITTER_PRESETS.map((preset) => {
              const active = isPresetMatch(preset.percentages);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.percentages)}
                  className={`min-h-[38px] px-3.5 text-xs font-mono tabular-nums rounded-lg border transition-all cursor-pointer ${
                    active
                      ? 'btn-primary'
                      : 'btn-ghost'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8E8E93] font-mono tabular-nums">
            <span>
              Terbagi <strong className="text-[#FAFAFA]">{formatIDR(allocatedTotal)}</strong>
            </span>
            {remainingAmount !== 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#FAFAFA]">
                  {remainingAmount > 0
                    ? `Sisa ${formatIDR(remainingAmount)}`
                    : `Lebih ${formatIDR(Math.abs(remainingAmount))}`}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Sleek Segmented Ratio Bar */}
      <div
        className="h-1.5 w-full rounded-full glass-well overflow-hidden flex gap-0.5"
        role="img"
        aria-label={`Proporsi DANA ${activePercentages.dana}%, Livin ${activePercentages.livin}%, SeaBank ${activePercentages.seabank}%`}
      >
        {SPLITTER_ACCOUNTS.map((account) => {
          const visual = ACCOUNT_VISUALS[account.id];
          const widthPct = Math.max(
            0,
            Math.min(100, (activePercentages[account.id] / ratioDenominator) * 100)
          );
          return (
            <div
              key={account.id}
              className={`h-full rounded-full transition-[width] duration-300 ease-out ${visual.barClass}`}
              style={{ width: `${widthPct}%` }}
            />
          );
        })}
      </div>

      {/* 3-Account Nested Grid (#141414) */}
      <div className="bento-card-nested grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.07] overflow-hidden">
        {SPLITTER_ACCOUNTS.map((account) => {
          const amount = activeAmounts[account.id];
          const pct = activePercentages[account.id];
          const isCopied = copiedId === account.id;
          const hasCopyError = copyErrorId === account.id;
          const visual = ACCOUNT_VISUALS[account.id];

          return (
            <div
              key={account.id}
              className="p-5 flex flex-col justify-between gap-4 hover:bg-white/[0.03] transition-colors"
            >
              <div className="space-y-3">
                {/* Account Title & Percentage */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-xs shrink-0 ${visual.dotClass}`} aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[#FAFAFA] truncate">
                      {account.name}
                    </h3>
                  </div>

                  <span className={`text-xs font-mono font-medium tabular-nums shrink-0 ${visual.pctTextClass}`}>
                    {pct}%
                  </span>
                </div>

                {/* Calculated Nominal */}
                <p className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#FAFAFA] tracking-tight">
                  {formatIDR(amount)}
                </p>

                {/* Allocation Input */}
                {state.mode === 'percentage' ? (
                  <div className="relative">
                    <input
                      id={`splitter-pct-${account.id}`}
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      aria-label={`Persentase ${account.name}`}
                      value={state.percentages[account.id]}
                      onChange={(e) => handlePercentageChange(account.id, e.target.value)}
                      className="w-full min-h-[38px] px-3 pr-8 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#52525B]">
                      %
                    </span>
                  </div>
                ) : (
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#52525B]">
                      Rp
                    </span>
                    <input
                      id={`splitter-amt-${account.id}`}
                      type="text"
                      inputMode="numeric"
                      aria-label={`Nominal manual ${account.name}`}
                      value={
                        state.manualAmounts[account.id] === 0
                          ? ''
                          : String(state.manualAmounts[account.id])
                      }
                      onChange={(e) => handleManualAmountChange(account.id, e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[38px] pl-9 pr-3 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
                    />
                  </div>
                )}
              </div>

              {/* Copy Nominal Button */}
              <button
                type="button"
                onClick={() => void handleCopyNominal(account.id, amount)}
                disabled={amount <= 0}
                className={`w-full min-h-[38px] px-3 inline-flex items-center justify-center gap-2 text-xs font-medium rounded-lg transition-all active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isCopied ? 'btn-primary' : 'btn-ghost'
                }`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {isCopied ? (
                    <motion.span
                      key="copied"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.14 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Tersalin</span>
                    </motion.span>
                  ) : hasCopyError ? (
                    <motion.span
                      key="error"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.14 }}
                    >
                      Gagal
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.14 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          );
        })}
      </div>

      {/* Footer Note & Record to Savings */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px] text-[#8E8E93]">
        <span>Transfer dilakukan manual ke tiap rekening.</span>

        {onRecordSplitToSavings && (
          <button
            type="button"
            disabled={allocatedTotal <= 0}
            onClick={() => {
              onRecordSplitToSavings(activeAmounts);
              setRecordedToSavings(true);
              window.setTimeout(() => setRecordedToSavings(false), 2000);
            }}
            className={`min-h-[36px] px-3.5 inline-flex items-center justify-center gap-2 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              recordedToSavings ? 'btn-primary' : 'btn-ghost'
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              {recordedToSavings ? (
                <motion.span
                  key="saved"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.14 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Masuk ke Tabungan</span>
                </motion.span>
              ) : (
                <motion.span
                  key="record"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.14 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <Target className="w-3.5 h-3.5 text-[#FAFAFA]" />
                  <span>Catat ke Target Tabungan</span>
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        )}
      </div>
    </motion.section>
  );
};
