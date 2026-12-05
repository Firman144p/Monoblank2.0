import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Edit3,
  Landmark,
  PiggyBank,
  Plus,
  RotateCcw,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { formatCompactIDR, formatIDR } from '../utils/formatters';
import {
  AccountAmounts,
  SPLITTER_ACCOUNTS,
  SplitterAccountId,
} from '../utils/moneySplitter';
import {
  calculateAccountSavingsProgress,
  calculateOverallSavingsSummary,
  formatMonthIndonesian,
  getMonthSavedAmounts,
  SavingsTargetsState,
} from '../utils/savingsTargets';

interface SavingsTargetsCardProps {
  selectedMonth: string;
  state: SavingsTargetsState;
  onUpdateTarget: (accountId: SplitterAccountId, targetAmount: number) => void;
  onAddDeposit: (accountId: SplitterAccountId, amount: number) => void;
  onSetSavedAmount: (accountId: SplitterAccountId, amount: number) => void;
}

const TARGET_PRESETS = [500_000, 1_000_000, 2_000_000] as const;
const QUICK_DEPOSITS = [50_000, 100_000, 250_000] as const;

const ACCOUNT_STYLES: Record<
  SplitterAccountId,
  {
    icon: React.ComponentType<{ className?: string }>;
    dotClass: string;
    barClass: string;
    accentTextClass: string;
  }
> = {
  dana: {
    icon: Wallet,
    dotClass: 'bg-white',
    barClass: 'bg-gradient-to-r from-white/80 to-white shadow-[0_0_8px_rgba(255,255,255,0.4)]',
    accentTextClass: 'text-[#FAFAFA]',
  },
  livin: {
    icon: Landmark,
    dotClass: 'bg-white/65',
    barClass: 'bg-white/65',
    accentTextClass: 'text-[#FAFAFA]',
  },
  seabank: {
    icon: PiggyBank,
    dotClass: 'bg-white/35',
    barClass: 'bg-white/35',
    accentTextClass: 'text-[#8E8E93]',
  },
};

export const SavingsTargetsCard: React.FC<SavingsTargetsCardProps> = ({
  selectedMonth,
  state,
  onUpdateTarget,
  onAddDeposit,
  onSetSavedAmount,
}) => {
  const [editingMode, setEditingMode] = useState<{
    accountId: SplitterAccountId;
    kind: 'target' | 'saved';
  } | null>(null);
  const [editInput, setEditInput] = useState('');
  const [depositInputs, setDepositInputs] = useState<Record<SplitterAccountId, string>>({
    dana: '',
    livin: '',
    seabank: '',
  });

  const monthSaved: AccountAmounts = useMemo(
    () => getMonthSavedAmounts(state, selectedMonth),
    [state, selectedMonth]
  );

  const overall = useMemo(
    () => calculateOverallSavingsSummary(state.targets, monthSaved),
    [state.targets, monthSaved]
  );

  const monthLabel = useMemo(() => formatMonthIndonesian(selectedMonth), [selectedMonth]);

  const startEdit = (accountId: SplitterAccountId, kind: 'target' | 'saved') => {
    const initialVal = kind === 'target' ? state.targets[accountId] : monthSaved[accountId];
    setEditingMode({ accountId, kind });
    setEditInput(initialVal > 0 ? String(initialVal) : '');
  };

  const commitEdit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingMode) return;
    const cleaned = editInput.replace(/[^\d]/g, '');
    const numeric = cleaned === '' ? 0 : Number(cleaned);
    if (editingMode.kind === 'target') {
      onUpdateTarget(editingMode.accountId, numeric);
    } else {
      onSetSavedAmount(editingMode.accountId, numeric);
    }
    setEditingMode(null);
    setEditInput('');
  };

  const handleDepositSubmit = (e: React.FormEvent, accountId: SplitterAccountId) => {
    e.preventDefault();
    const cleaned = depositInputs[accountId].replace(/[^\d]/g, '');
    const numeric = cleaned === '' ? 0 : Number(cleaned);
    if (numeric <= 0) return;
    onAddDeposit(accountId, numeric);
    setDepositInputs((prev) => ({ ...prev, [accountId]: '' }));
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Target Tabungan Bulanan"
      className="bento-card p-6 space-y-5"
    >
      {/* Header & Inline Aggregate Progress */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b glass-divider">
        <div className="flex items-center gap-2.5">
          <Target className="w-4 h-4 text-[#FAFAFA] shrink-0" />
          <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
            Target Tabungan
          </h2>
          <span className="text-xs text-[#52525B]" aria-hidden="true">·</span>
          <span className="text-xs text-[#8E8E93]">{monthLabel}</span>
        </div>

        {/* Unboxed Inline Monthly Progress */}
        <div className="min-w-0 lg:w-[320px] space-y-1.5">
          <div className="flex items-baseline justify-between gap-3 text-xs font-mono tabular-nums">
            <span className="text-[#FAFAFA] font-semibold">
              {formatIDR(overall.totalSaved)}{' '}
              <span className="font-normal text-[#8E8E93]">
                / {overall.totalTarget > 0 ? formatIDR(overall.totalTarget) : 'Rp 0'}
              </span>
            </span>
            <span className={overall.percentage >= 100 ? 'text-[#FAFAFA]' : 'text-[#8E8E93]'}>
              {overall.totalTarget > 0 ? `${overall.percentage}%` : '—'}
            </span>
          </div>
          <div
            className="h-1.5 w-full rounded-full glass-well overflow-hidden"
            role="progressbar"
            aria-valuenow={overall.cappedPercentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progres total target tabungan"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-white/80 to-white shadow-[0_0_10px_rgba(255,255,255,0.45)] transition-[width] duration-300 ease-out"
              style={{ width: `${overall.cappedPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3-Account Nested Grid (#141414) */}
      <div className="bento-card-nested grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.07] overflow-hidden">
        {SPLITTER_ACCOUNTS.map((account) => {
          const style = ACCOUNT_STYLES[account.id];
          const saved = monthSaved[account.id];
          const target = state.targets[account.id];
          const progress = calculateAccountSavingsProgress(saved, target);
          const isEditingTarget =
            editingMode?.accountId === account.id && editingMode.kind === 'target';
          const isEditingSaved =
            editingMode?.accountId === account.id && editingMode.kind === 'saved';

          return (
            <div
              key={account.id}
              className="p-5 flex flex-col justify-between gap-4 hover:bg-white/[0.03] transition-colors"
            >
              <div className="space-y-3.5">
                {/* Account Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-xs shrink-0 ${style.dotClass}`} aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[#FAFAFA] truncate">
                      {account.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      isEditingTarget ? setEditingMode(null) : startEdit(account.id, 'target')
                    }
                    aria-label={`Atur target ${account.name}`}
                    className="min-h-[28px] px-2.5 inline-flex items-center gap-1 text-[11px] font-medium btn-ghost rounded-md shrink-0 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Target</span>
                  </button>
                </div>

                {/* Inline Target Editor OR Progress Display */}
                <AnimatePresence mode="wait" initial={false}>
                  {isEditingTarget ? (
                    <motion.form
                      key="edit-target"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      onSubmit={commitEdit}
                      className="space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`target-input-${account.id}`}
                          className="text-[11px] font-medium text-[#FAFAFA]"
                        >
                          Target {account.name}
                        </label>
                        <button
                          type="button"
                          onClick={() => setEditingMode(null)}
                          aria-label="Tutup"
                          className="text-[#8E8E93] hover:text-[#FAFAFA] p-0.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#52525B]">
                          Rp
                        </span>
                        <input
                          id={`target-input-${account.id}`}
                          type="text"
                          inputMode="numeric"
                          autoFocus
                          value={editInput}
                          onChange={(e) => setEditInput(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="0"
                          className="w-full min-h-[36px] pl-9 pr-3 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {TARGET_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setEditInput(String(preset))}
                            className="px-2 py-1 text-[11px] font-mono tabular-nums rounded glass-chip text-[#8E8E93] hover:text-[#FAFAFA] cursor-pointer"
                          >
                            {formatCompactIDR(preset)}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="flex-1 min-h-[34px] text-xs btn-primary rounded-lg cursor-pointer"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateTarget(account.id, 0);
                            setEditingMode(null);
                          }}
                          className="min-h-[34px] px-2.5 text-[11px] btn-ghost text-[#8E8E93] hover:text-[#FAFAFA] rounded-lg cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </motion.form>
                  ) : isEditingSaved ? (
                    <motion.form
                      key="edit-saved"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      onSubmit={commitEdit}
                      className="space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`saved-input-${account.id}`}
                          className="text-[11px] font-medium text-[#FAFAFA]"
                        >
                          Koreksi {account.name}
                        </label>
                        <button
                          type="button"
                          onClick={() => setEditingMode(null)}
                          aria-label="Tutup"
                          className="text-[#8E8E93] hover:text-[#FAFAFA] p-0.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#52525B]">
                          Rp
                        </span>
                        <input
                          id={`saved-input-${account.id}`}
                          type="text"
                          inputMode="numeric"
                          autoFocus
                          value={editInput}
                          onChange={(e) => setEditInput(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="0"
                          className="w-full min-h-[36px] pl-9 pr-3 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="flex-1 min-h-[34px] text-xs btn-primary rounded-lg cursor-pointer"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSetSavedAmount(account.id, 0);
                            setEditingMode(null);
                          }}
                          title="Reset ke Rp 0"
                          aria-label={`Reset progres ${account.name}`}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center btn-ghost text-[#8E8E93] hover:text-[#FAFAFA] rounded-lg cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.form>
                  ) : (
                    <motion.div
                      key="progress-display"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-3"
                    >
                      {/* Nominal vs Target */}
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xl font-semibold font-mono tabular-nums text-[#FAFAFA] tracking-tight truncate">
                            {formatIDR(progress.saved)}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-[#8E8E93] mt-0.5">
                            {progress.target > 0 ? `/ ${formatIDR(progress.target)}` : 'Tanpa target'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => startEdit(account.id, 'saved')}
                          className="text-[11px] text-[#8E8E93] hover:text-[#FAFAFA] underline underline-offset-4 shrink-0 cursor-pointer"
                        >
                          Ubah
                        </button>
                      </div>

                      {/* Sleek Progress Track */}
                      <div className="space-y-1.5">
                        <div
                          className="h-2 w-full rounded-full glass-well overflow-hidden"
                          role="progressbar"
                          aria-valuenow={progress.cappedPercentage}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`Progres ${account.name}`}
                        >
                          <div
                            className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                              progress.status === 'achieved'
                                ? 'bg-gradient-to-r from-white/85 to-white shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                                : style.barClass
                            }`}
                            style={{ width: `${progress.cappedPercentage}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                          {progress.status === 'unset' ? (
                            <span className="text-[#52525B]">—</span>
                          ) : progress.status === 'achieved' ? (
                            <span className="inline-flex items-center gap-1 text-[#FAFAFA] font-medium">
                              <Check className="w-3 h-3" />
                              <span>{progress.percentage}%</span>
                            </span>
                          ) : (
                            <span className={style.accentTextClass}>{progress.percentage}%</span>
                          )}

                          <span className="text-[#8E8E93] truncate">
                            {progress.status === 'unset'
                              ? 'Atur target'
                              : progress.status === 'achieved'
                              ? progress.surplus > 0
                                ? `+${formatCompactIDR(progress.surplus)}`
                                : 'Tercapai'
                              : `-${formatCompactIDR(progress.remaining)}`}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Quick Deposit Controls */}
              <div className="pt-3 border-t glass-divider space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_DEPOSITS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => onAddDeposit(account.id, amt)}
                      className="px-2 py-1 text-[11px] font-mono tabular-nums rounded glass-chip text-[#8E8E93] hover:text-[#FAFAFA] hover:bg-white/[0.09] active:scale-[0.97] transition-all cursor-pointer"
                    >
                      +{formatCompactIDR(amt).replace('Rp ', '')}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => handleDepositSubmit(e, account.id)}
                  className="flex items-center gap-1.5"
                >
                  <div className="relative flex-1 min-w-0">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[#52525B]">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Setor ${account.name}`}
                      value={depositInputs[account.id]}
                      onChange={(e) =>
                        setDepositInputs((prev) => ({
                          ...prev,
                          [account.id]: e.target.value.replace(/[^\d]/g, ''),
                        }))
                      }
                      placeholder="Nominal..."
                      className="w-full min-h-[36px] pl-8 pr-2 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA] placeholder:text-[#52525B]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!depositInputs[account.id]}
                    aria-label={`Tambah setoran ${account.name}`}
                    className="min-h-[36px] px-3 inline-flex items-center justify-center gap-1 text-xs font-medium rounded-lg btn-ghost active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Setor</span>
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
};
