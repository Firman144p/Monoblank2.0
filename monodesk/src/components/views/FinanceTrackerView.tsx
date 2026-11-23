import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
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

    const totalBudgetLimit = budgets.reduce((sum, b) => sum + b.monthlyLimit, 0);
    const remainingBudget = totalBudgetLimit > 0 ? totalBudgetLimit - expense : income - expense;

    return { income, expense, totalBudgetLimit, remainingBudget, spentByCategory };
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#27272A]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            Quick Finance Tracker
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Pencatatan cepat Rupiah (IDR) & batas pengeluaran per kategori
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="finance-month" className="text-xs text-[#A1A1AA]">
            Bulan:
          </label>
          <input
            id="finance-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-h-[36px] px-2.5 bg-[#111113] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
          />
        </div>
      </div>

      {/* Month Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="border border-[#27272A] bg-[#111113] rounded-lg p-4">
          <p className="text-xs text-[#A1A1AA]">Pemasukan Bulan Ini</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#FAFAFA] mt-1">
            {formatIDR(summary.income)}
          </p>
        </div>
        <div className="border border-[#27272A] bg-[#111113] rounded-lg p-4">
          <p className="text-xs text-[#A1A1AA]">Pengeluaran Bulan Ini</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#FAFAFA] mt-1">
            {formatIDR(summary.expense)}
          </p>
        </div>
        <div className="border border-[#27272A] bg-[#111113] rounded-lg p-4">
          <p className="text-xs text-[#A1A1AA]">
            {summary.totalBudgetLimit > 0 ? 'Sisa Batas Anggaran' : 'Selisih Bersih'}
          </p>
          <p
            className={`text-xl font-semibold font-mono tabular-nums mt-1 ${
              summary.remainingBudget < 0 ? 'text-red-400' : 'text-[#FAFAFA]'
            }`}
          >
            {formatIDR(summary.remainingBudget)}
          </p>
        </div>
      </div>

      {/* Quick Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="border border-[#27272A] bg-[#111113] rounded-lg p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#FAFAFA]">Catat Transaksi Cepat</span>
          <div className="inline-flex p-0.5 bg-[#09090B] border border-[#27272A] rounded-md">
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                setCategory(DEFAULT_EXPENSE_CATEGORIES[0]);
              }}
              className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                txType === 'expense' ? 'bg-[#FAFAFA] text-[#09090B]' : 'text-[#A1A1AA]'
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
              className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                txType === 'income' ? 'bg-[#FAFAFA] text-[#09090B]' : 'text-[#A1A1AA]'
              }`}
            >
              Pemasukan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <input
            type="number"
            min="1"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Nominal Rp (mis. 45000)"
            className="lg:col-span-3 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm font-mono tabular-nums text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="lg:col-span-3 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA]"
          >
            {entryCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.FINANCE_NOTE_MAX}
            placeholder="Catatan singkat..."
            className="lg:col-span-3 min-h-[40px] px-3 bg-[#09090B] border border-[#27272A] rounded-md text-sm text-[#FAFAFA] placeholder:text-[#52525B]"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="lg:col-span-2 min-h-[40px] px-2.5 bg-[#09090B] border border-[#27272A] rounded-md text-xs font-mono text-[#FAFAFA]"
          />
          <button
            type="submit"
            disabled={submitting || !amount}
            className="lg:col-span-1 inline-flex items-center justify-center gap-1 min-h-[40px] px-3 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="lg:hidden">Catat</span>
          </button>
        </div>
      </form>

      {/* Main Split: Category Limits & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Category Budgets */}
        <section className="lg:col-span-5 border border-[#27272A] bg-[#111113] rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#FAFAFA]">Batas Pengeluaran per Kategori</h2>
            <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
              Total batas: {formatIDR(summary.totalBudgetLimit)}
            </span>
          </div>

          <div className="space-y-3.5">
            {budgetRows.map((row) => {
              const isEditing = editingCat === row.category;
              return (
                <div key={row.category} className="space-y-1.5 pb-3 border-b border-[#27272A] last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#FAFAFA] truncate">{row.category}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[11px] ${
                          row.status === 'Melebihi batas'
                            ? 'text-red-400'
                            : row.status === 'Mendekati batas'
                            ? 'text-amber-300'
                            : 'text-[#71717A]'
                        }`}
                      >
                        {row.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCat(isEditing ? null : row.category);
                          setLimitInput(String(row.limit || ''));
                        }}
                        aria-label={`Atur batas ${row.category}`}
                        className="p-1 text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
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
                        placeholder="Batas bulanan IDR"
                        className="flex-1 min-h-[34px] px-2.5 bg-[#09090B] border border-[#27272A] rounded text-xs font-mono text-[#FAFAFA]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveLimit(row.category)}
                        className="px-3 min-h-[34px] text-xs font-medium bg-[#FAFAFA] text-[#09090B] rounded cursor-pointer"
                      >
                        Simpan
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#A1A1AA]">
                        <span>{formatIDR(row.spent)}</span>
                        <span>{row.limit > 0 ? `/ ${formatIDR(row.limit)}` : 'Belum diatur'}</span>
                      </div>
                      {row.limit > 0 && (
                        <div className="h-1.5 w-full bg-[#18181B] rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-200 ${
                              row.spent > row.limit
                                ? 'bg-red-400'
                                : row.pct >= 80
                                ? 'bg-amber-300'
                                : 'bg-[#FAFAFA]'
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

        {/* Recent Transactions */}
        <section className="lg:col-span-7 border border-[#27272A] bg-[#111113] rounded-lg overflow-hidden">
          <div className="p-4 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#FAFAFA]">Daftar Transaksi Terbaru</h2>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="min-h-[32px] px-2.5 bg-[#09090B] border border-[#27272A] rounded text-xs text-[#FAFAFA]"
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
            <p className="p-5 text-sm text-[#71717A]">
              Belum ada transaksi pada bulan ini. Catat pemasukan atau pengeluaran pertama di atas.
            </p>
          ) : (
            <div className="divide-y divide-[#27272A]">
              {displayedTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#18181B]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#FAFAFA] truncate">
                      {tx.note || tx.category}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-[#71717A] mt-0.5">
                      <span>{tx.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{tx.date}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-mono tabular-nums font-medium ${
                        tx.type === 'income' ? 'text-emerald-400' : 'text-[#FAFAFA]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatIDR(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteTransaction(tx)}
                      aria-label="Hapus transaksi"
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#71717A] hover:text-red-400 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
