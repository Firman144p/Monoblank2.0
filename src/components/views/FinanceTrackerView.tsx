import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  CategoryBudget,
  FinanceTransaction,
  TransactionType,
} from '../../types/workspace';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  formatIDR,
  getCurrentMonthISO,
  getTodayISO,
} from '../../utils/formatters';
import { AccountAmounts, SplitterAccountId } from '../../utils/moneySplitter';
import {
  addAccountDeposit,
  applySplitToMonthSavings,
  loadSavingsTargetsState,
  saveSavingsTargetsState,
  SavingsTargetsState,
  setAccountSavedAmount,
  updateAccountTarget,
} from '../../utils/savingsTargets';
import { MoneySplitterCard } from '../MoneySplitterCard';
import { SavingsTargetsCard } from '../SavingsTargetsCard';

interface FinanceTrackerViewProps {
  transactions: FinanceTransaction[];
  budgets: CategoryBudget[];
  onCreateTransaction: (data: {
    type: TransactionType;
    amount: number;
    category: string;
    note: string;
    date: string;
  }) => Promise<void>;
  onRequestDeleteTransaction: (tx: FinanceTransaction) => void;
  onUpsertCategoryBudget: (category: string, monthlyLimit: number) => Promise<void>;
}

export const FinanceTrackerView: React.FC<FinanceTrackerViewProps> = ({
  transactions,
  budgets,
  onCreateTransaction,
  onRequestDeleteTransaction,
  onUpsertCategoryBudget,
}) => {
  const today = getTodayISO();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [filterCat, setFilterCat] = useState<string>('all');

  // Quick Entry Form State
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);
  const [submitting, setSubmitting] = useState(false);

  // Budget edit inline state
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');

  // Monthly Savings Targets per Account (DANA, Livin', SeaBank)
  const [savingsState, setSavingsState] = useState<SavingsTargetsState>(() =>
    loadSavingsTargetsState()
  );

  useEffect(() => {
    saveSavingsTargetsState(savingsState);
  }, [savingsState]);

  const handleUpdateAccountTarget = (accountId: SplitterAccountId, targetAmount: number) => {
    setSavingsState((prev) => updateAccountTarget(prev, accountId, targetAmount));
  };

  const handleAddAccountDeposit = (accountId: SplitterAccountId, depositAmount: number) => {
    setSavingsState((prev) => addAccountDeposit(prev, selectedMonth, accountId, depositAmount));
  };

  const handleSetAccountSaved = (accountId: SplitterAccountId, savedAmount: number) => {
    setSavingsState((prev) => setAccountSavedAmount(prev, selectedMonth, accountId, savedAmount));
  };

  const handleRecordSplitToSavings = (amounts: AccountAmounts) => {
    setSavingsState((prev) => applySplitToMonthSavings(prev, selectedMonth, amounts));
  };

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.date.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    const spentByCategory: Record<string, number> = {};

    for (const tx of monthTransactions) {
      if (tx.type === 'income') {
        income += tx.amount;
      } else {
        expense += tx.amount;
        spentByCategory[tx.category] = (spentByCategory[tx.category] || 0) + tx.amount;
      }
    }

    const netBalance = income - expense;
    const totalBudgetLimit = budgets.reduce((sum, b) => sum + b.monthlyLimit, 0);
    const remainingBudget = totalBudgetLimit > 0 ? totalBudgetLimit - expense : netBalance;

    return { income, expense, netBalance, totalBudgetLimit, remainingBudget, spentByCategory };
  }, [monthTransactions, budgets]);

  const displayedTransactions = useMemo(() => {
    if (filterCat === 'all') return monthTransactions;
    return monthTransactions.filter((t) => t.category === filterCat);
  }, [monthTransactions, filterCat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.round(Number(amount));
    if (!numeric || numeric <= 0 || submitting) return;
    setSubmitting(true);
    try {
      await onCreateTransaction({
        type: txType,
        amount: Math.min(numeric, BLUEPRINT_LIMITS.FINANCE_AMOUNT_MAX),
        category,
        note: note.trim().slice(0, BLUEPRINT_LIMITS.FINANCE_NOTE_MAX),
        date,
      });
      setAmount('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveLimit = async (cat: string) => {
    const val = Math.max(0, Math.round(Number(limitInput) || 0));
    await onUpsertCategoryBudget(cat, val);
    setEditingCat(null);
    setLimitInput('');
  };

  const entryCategories = txType === 'expense' ? DEFAULT_EXPENSE_CATEGORIES : DEFAULT_INCOME_CATEGORIES;

  const budgetRows = useMemo(() => {
    const budgetMap = new Map<string, number>(budgets.map((b) => [b.category, b.monthlyLimit]));
    const allCats = Array.from(
      new Set([
        ...DEFAULT_EXPENSE_CATEGORIES,
        ...budgets.map((b) => b.category),
        ...Object.keys(summary.spentByCategory),
      ])
    );
    return allCats.map((cat) => {
      const spent = summary.spentByCategory[cat] || 0;
      const limit = budgetMap.get(cat) ?? 0;
      const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
      const status =
        limit <= 0
          ? 'Tanpa batas'
          : spent > limit
          ? 'Melebihi batas'
          : pct >= 80
          ? 'Mendekati batas'
          : 'Aman';
      return { category: cat, spent, limit, pct, status };
    });
  }, [budgets, summary.spentByCategory]);

  const expenseRatioPct =
    summary.income > 0 ? Math.min(100, Math.round((summary.expense / summary.income) * 100)) : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b glass-divider">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#FAFAFA]">
            Keuangan IDR
          </h1>
          <p className="text-xs text-[#8E8E93] mt-0.5">
            Arus kas bulanan, pembagi dana 3 rekening, dan target tabungan
          </p>
        </div>
        <input
          id="finance-month"
          aria-label="Pilih bulan"
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="min-h-[36px] px-3 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
        />
      </div>

      {/* TOP ROW: 3 Large KPI Cards (Saldo Bersih | Pemasukan | Pengeluaran) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* KPI 1: Saldo Bersih */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Saldo Bersih"
          className="bento-card p-6 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#8E8E93]">Saldo Bersih</p>
            <span className="text-[11px] font-mono text-[#52525B] tabular-nums">
              {selectedMonth}
            </span>
          </div>
          <p
            className={`text-2xl sm:text-[26px] font-semibold font-mono tabular-nums tracking-tight ${
              summary.netBalance < 0 ? 'text-[#8E8E93]' : 'text-[#FAFAFA]'
            }`}
          >
            {summary.netBalance < 0 ? '-' : ''}
            {formatIDR(Math.abs(summary.netBalance))}
          </p>
          {summary.totalBudgetLimit > 0 && (
            <p className="text-[11px] font-mono tabular-nums text-[#8E8E93]">
              Sisa anggaran: {formatIDR(summary.remainingBudget)}
            </p>
          )}
        </motion.section>

        {/* KPI 2: Pemasukan */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Pemasukan"
          className="bento-card p-6 space-y-2"
        >
          <p className="text-xs text-[#8E8E93]">Pemasukan</p>
          <p className="text-2xl sm:text-[26px] font-semibold font-mono tabular-nums text-[#FAFAFA] tracking-tight">
            {formatIDR(summary.income)}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#52525B]">
            {monthTransactions.filter((t) => t.type === 'income').length} transaksi masuk
          </p>
        </motion.section>

        {/* KPI 3: Pengeluaran */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Pengeluaran"
          className="bento-card p-6 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#8E8E93]">Pengeluaran</p>
            {summary.income > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-[#8E8E93]">
                {Math.round((summary.expense / summary.income) * 100)}%
              </span>
            )}
          </div>
          <p className="text-2xl sm:text-[26px] font-semibold font-mono tabular-nums text-[#FAFAFA] tracking-tight">
            {formatIDR(summary.expense)}
          </p>
          {summary.income > 0 ? (
            <div className="h-1.5 w-full glass-well rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                  summary.expense > summary.income
                    ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                    : summary.expense / summary.income >= 0.8
                    ? 'bg-white/75'
                    : 'bg-white/40'
                }`}
                style={{ width: `${expenseRatioPct}%` }}
              />
            </div>
          ) : (
            <p className="text-[11px] font-mono tabular-nums text-[#52525B]">
              {monthTransactions.filter((t) => t.type === 'expense').length} transaksi keluar
            </p>
          )}
        </motion.section>
      </div>

      {/* BOTTOM ROW: Quick Input & Limits (5 cols) | Daily Transaction History (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-5">
          {/* Quick Transaction Input */}
          <form
            onSubmit={handleSubmit}
            className="bento-card p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Catat Transaksi
              </h2>
              <div className="inline-flex p-1 glass-well rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    setCategory(DEFAULT_EXPENSE_CATEGORIES[0]);
                  }}
                  className={`relative px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    txType === 'expense'
                      ? 'text-[#FAFAFA]'
                      : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                  }`}
                >
                  {txType === 'expense' && (
                    <motion.span
                      layoutId="finance-type-pill"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                      className="absolute inset-0 glass-pill-active rounded-md pointer-events-none"
                    />
                  )}
                  <span className="relative z-10">Keluar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setCategory(DEFAULT_INCOME_CATEGORIES[0]);
                  }}
                  className={`relative px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    txType === 'income'
                      ? 'text-[#FAFAFA]'
                      : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                  }`}
                >
                  {txType === 'income' && (
                    <motion.span
                      layoutId="finance-type-pill"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                      className="absolute inset-0 glass-pill-active rounded-md pointer-events-none"
                    />
                  )}
                  <span className="relative z-10">Masuk</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="number"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Nominal Rp"
                  className="min-h-[40px] px-3.5 glass-input rounded-lg text-sm font-mono tabular-nums text-[#FAFAFA] placeholder:text-[#52525B]"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="min-h-[40px] px-3 glass-input rounded-lg text-sm text-[#FAFAFA]"
                >
                  {entryCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.FINANCE_NOTE_MAX}
                  placeholder="Catatan transaksi..."
                  className="sm:col-span-7 min-h-[40px] px-3.5 glass-input rounded-lg text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
                />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="sm:col-span-5 min-h-[40px] px-2.5 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !amount}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 text-xs btn-primary rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-45"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{submitting ? 'Menyimpan...' : 'Simpan Transaksi'}</span>
              </button>
            </div>
          </form>

          {/* Category Limits */}
          <section className="bento-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b glass-divider">
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Batas Kategori
              </h2>
              <span className="text-xs font-mono text-[#8E8E93] tabular-nums">
                {formatIDR(summary.totalBudgetLimit)}
              </span>
            </div>

            <div className="space-y-3.5">
              {budgetRows.map((row) => {
                const isEditing = editingCat === row.category;
                return (
                  <div
                    key={row.category}
                    className="space-y-1.5 pb-3 border-b border-white/[0.06] last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#FAFAFA] truncate">
                        {row.category}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {(row.status === 'Melebihi batas' || row.status === 'Mendekati batas') && (
                          <span
                            className={`text-[11px] font-mono ${
                              row.status === 'Melebihi batas'
                                ? 'text-[#FAFAFA] font-semibold'
                                : 'text-[#8E8E93]'
                            }`}
                          >
                            {row.status === 'Melebihi batas' ? 'Lewat' : '80%+'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(isEditing ? null : row.category);
                            setLimitInput(String(row.limit || ''));
                          }}
                          aria-label={`Atur batas ${row.category}`}
                          className="p-1 text-[#8E8E93] hover:text-[#FAFAFA] cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          min="0"
                          value={limitInput}
                          onChange={(e) => setLimitInput(e.target.value)}
                          placeholder="Batas Rp"
                          className="flex-1 min-h-[34px] px-2.5 glass-input rounded-lg text-xs font-mono tabular-nums text-[#FAFAFA]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveLimit(row.category)}
                          className="px-3 min-h-[34px] text-xs btn-primary rounded-lg cursor-pointer"
                        >
                          Simpan
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#8E8E93]">
                          <span className="text-[#FAFAFA]">{formatIDR(row.spent)}</span>
                          <span>{row.limit > 0 ? `/ ${formatIDR(row.limit)}` : '—'}</span>
                        </div>
                        {row.limit > 0 && (
                          <div className="h-1.5 w-full glass-well rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-200 ${
                                row.spent > row.limit
                                  ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.4)]'
                                  : row.pct >= 80
                                  ? 'bg-white/70'
                                  : 'bg-white/35'
                              }`}
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Daily Transaction History (7 cols) */}
        <section className="lg:col-span-7 bento-card overflow-hidden">
          <div className="px-6 py-4 border-b glass-divider flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                Riwayat Transaksi Harian
              </h2>
              <p className="text-xs text-[#8E8E93] font-mono tabular-nums mt-0.5">
                {displayedTransactions.length} entri tercatat
              </p>
            </div>
            <select
              aria-label="Filter kategori transaksi"
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="min-h-[34px] px-3 glass-input rounded-lg text-xs text-[#FAFAFA]"
            >
              <option value="all">Semua Kategori</option>
              {Array.from(new Set(monthTransactions.map((t) => t.category))).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {displayedTransactions.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#8E8E93]">
              Belum ada transaksi bulan ini.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              <AnimatePresence initial={false}>
                {displayedTransactions.map((tx) => (
                  <motion.div
                    key={tx.id}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        aria-hidden="true"
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                          tx.type === 'income'
                            ? 'glass-chip text-[#FAFAFA]'
                            : 'glass-well text-[#8E8E93]'
                        }`}
                      >
                        {tx.type === 'income' ? (
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#FAFAFA] truncate">
                          {tx.note || tx.category}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-[#8E8E93] mt-0.5">
                          <span className="truncate">{tx.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums shrink-0">{tx.date}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`text-sm font-mono tabular-nums font-medium whitespace-nowrap ${
                          tx.type === 'income' ? 'text-[#FAFAFA]' : 'text-[#8E8E93]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatIDR(tx.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteTransaction(tx)}
                        aria-label="Hapus transaksi"
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#52525B] hover:text-[#FAFAFA] rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>

      {/* Money Extractor / Splitter to 3 Accounts (DANA, Livin', SeaBank) */}
      <MoneySplitterCard onRecordSplitToSavings={handleRecordSplitToSavings} />

      {/* Monthly Savings Targets per Account (DANA, Livin', SeaBank) */}
      <SavingsTargetsCard
        selectedMonth={selectedMonth}
        state={savingsState}
        onUpdateTarget={handleUpdateAccountTarget}
        onAddDeposit={handleAddAccountDeposit}
        onSetSavedAmount={handleSetAccountSaved}
      />
    </div>
  );
};
