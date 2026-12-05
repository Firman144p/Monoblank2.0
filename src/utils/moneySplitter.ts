export type SplitterAccountId = 'dana' | 'livin' | 'seabank';

export type SplitterMode = 'percentage' | 'manual';

export interface SplitterAccountMeta {
  id: SplitterAccountId;
  name: string;
  subtitle: string;
}

export const SPLITTER_ACCOUNTS: readonly SplitterAccountMeta[] = [
  { id: 'dana', name: 'DANA', subtitle: 'Dompet digital & harian' },
  { id: 'livin', name: "Livin'", subtitle: 'Operasional & tagihan' },
  { id: 'seabank', name: 'SeaBank', subtitle: 'Tabungan & cadangan' },
] as const;

export type AccountPercentages = Record<SplitterAccountId, number>;
export type AccountAmounts = Record<SplitterAccountId, number>;

export interface SplitterPreset {
  id: string;
  label: string;
  percentages: AccountPercentages;
}

export const SPLITTER_PRESETS: readonly SplitterPreset[] = [
  { id: '50-30-20', label: '50 / 30 / 20', percentages: { dana: 50, livin: 30, seabank: 20 } },
  { id: '50-25-25', label: '50 / 25 / 25', percentages: { dana: 50, livin: 25, seabank: 25 } },
  { id: '40-30-30', label: '40 / 30 / 30', percentages: { dana: 40, livin: 30, seabank: 30 } },
  { id: '20-50-30', label: '20 / 50 / 30', percentages: { dana: 20, livin: 50, seabank: 30 } },
] as const;

export interface PersistedSplitterState {
  mode: SplitterMode;
  incomingAmount: number;
  percentages: AccountPercentages;
  manualAmounts: AccountAmounts;
}

export const SPLITTER_STORAGE_KEY = 'monodesk_money_splitter_v1';
export const MAX_SPLITTER_AMOUNT = 100_000_000_000;

export const DEFAULT_SPLITTER_STATE: PersistedSplitterState = {
  mode: 'percentage',
  incomingAmount: 300_000,
  percentages: { dana: 50, livin: 30, seabank: 20 },
  manualAmounts: { dana: 150_000, livin: 90_000, seabank: 60_000 },
};

export function clampAmount(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(MAX_SPLITTER_AMOUNT, Math.round(value));
}

export function clampPercentage(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(100, Math.round(value * 10) / 10);
}

/**
 * Menghitung nominal pembagian IDR berdasarkan persentase.
 * Saat total persentase = 100%, sisa pembulatan didistribusikan dengan metode
 * Largest Remainder agar jumlah nominal seluruh rekening tepat sama dengan incomingAmount.
 */
export function calculatePercentageSplit(
  incomingAmount: number,
  percentages: AccountPercentages
): {
  amounts: AccountAmounts;
  totalPercentage: number;
  isExact100: boolean;
  allocatedTotal: number;
  remainingAmount: number;
} {
  const safeIncoming = clampAmount(incomingAmount);
  const safePcts: AccountPercentages = {
    dana: clampPercentage(percentages.dana),
    livin: clampPercentage(percentages.livin),
    seabank: clampPercentage(percentages.seabank),
  };

  const totalPercentage = Math.round((safePcts.dana + safePcts.livin + safePcts.seabank) * 10) / 10;
  const isExact100 = Math.abs(totalPercentage - 100) < 0.05;

  const ids: SplitterAccountId[] = ['dana', 'livin', 'seabank'];

  if (safeIncoming === 0) {
    return {
      amounts: { dana: 0, livin: 0, seabank: 0 },
      totalPercentage,
      isExact100,
      allocatedTotal: 0,
      remainingAmount: 0,
    };
  }

  if (isExact100) {
    const rawValues = ids.map((id) => {
      const exact = (safeIncoming * safePcts[id]) / 100;
      const floored = Math.floor(exact);
      return {
        id,
        floored,
        remainder: exact - floored,
        pct: safePcts[id],
      };
    });

    const flooredSum = rawValues.reduce((sum, item) => sum + item.floored, 0);
    let diff = safeIncoming - flooredSum;

    const sortedByRemainder = [...rawValues].sort((a, b) => {
      if (b.remainder !== a.remainder) return b.remainder - a.remainder;
      return b.pct - a.pct;
    });

    const amounts: AccountAmounts = { dana: 0, livin: 0, seabank: 0 };
    for (const entry of rawValues) {
      amounts[entry.id] = entry.floored;
    }
    let idx = 0;
    while (diff > 0 && sortedByRemainder.length > 0) {
      const target = sortedByRemainder[idx % sortedByRemainder.length];
      amounts[target.id] += 1;
      diff -= 1;
      idx += 1;
    }

    const allocatedTotal = amounts.dana + amounts.livin + amounts.seabank;
    return {
      amounts,
      totalPercentage: 100,
      isExact100: true,
      allocatedTotal,
      remainingAmount: safeIncoming - allocatedTotal,
    };
  }

  const amounts: AccountAmounts = {
    dana: Math.round((safeIncoming * safePcts.dana) / 100),
    livin: Math.round((safeIncoming * safePcts.livin) / 100),
    seabank: Math.round((safeIncoming * safePcts.seabank) / 100),
  };
  const allocatedTotal = amounts.dana + amounts.livin + amounts.seabank;

  return {
    amounts,
    totalPercentage,
    isExact100: false,
    allocatedTotal,
    remainingAmount: safeIncoming - allocatedTotal,
  };
}

export function calculateManualSplit(
  incomingAmount: number,
  manualAmounts: AccountAmounts
): {
  amounts: AccountAmounts;
  impliedPercentages: AccountPercentages;
  allocatedTotal: number;
  remainingAmount: number;
} {
  const safeIncoming = clampAmount(incomingAmount);
  const amounts: AccountAmounts = {
    dana: clampAmount(manualAmounts.dana),
    livin: clampAmount(manualAmounts.livin),
    seabank: clampAmount(manualAmounts.seabank),
  };
  const allocatedTotal = amounts.dana + amounts.livin + amounts.seabank;

  const pctFor = (val: number) => {
    if (safeIncoming <= 0) return 0;
    return Math.round((val / safeIncoming) * 1000) / 10;
  };

  return {
    amounts,
    impliedPercentages: {
      dana: pctFor(amounts.dana),
      livin: pctFor(amounts.livin),
      seabank: pctFor(amounts.seabank),
    },
    allocatedTotal,
    remainingAmount: safeIncoming - allocatedTotal,
  };
}

export function normalizePercentagesTo100(percentages: AccountPercentages): AccountPercentages {
  const safe: AccountPercentages = {
    dana: clampPercentage(percentages.dana),
    livin: clampPercentage(percentages.livin),
    seabank: clampPercentage(percentages.seabank),
  };
  const sum = safe.dana + safe.livin + safe.seabank;
  if (sum <= 0) {
    return { ...DEFAULT_SPLITTER_STATE.percentages };
  }
  const dana = Math.round((safe.dana / sum) * 1000) / 10;
  const livin = Math.round((safe.livin / sum) * 1000) / 10;
  const seabank = Math.max(0, Math.round((100 - dana - livin) * 10) / 10);
  return { dana, livin, seabank };
}

export function loadSplitterState(): PersistedSplitterState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_SPLITTER_STATE;
  }
  try {
    const raw = window.localStorage.getItem(SPLITTER_STORAGE_KEY);
    if (!raw) return DEFAULT_SPLITTER_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedSplitterState>;
    const mode: SplitterMode = parsed.mode === 'manual' ? 'manual' : 'percentage';
    const incomingAmount =
      typeof parsed.incomingAmount === 'number' && parsed.incomingAmount >= 0
        ? clampAmount(parsed.incomingAmount)
        : DEFAULT_SPLITTER_STATE.incomingAmount;
    const percentages: AccountPercentages = {
      dana: clampPercentage(
        parsed.percentages?.dana ?? DEFAULT_SPLITTER_STATE.percentages.dana
      ),
      livin: clampPercentage(
        parsed.percentages?.livin ?? DEFAULT_SPLITTER_STATE.percentages.livin
      ),
      seabank: clampPercentage(
        parsed.percentages?.seabank ?? DEFAULT_SPLITTER_STATE.percentages.seabank
      ),
    };
    const manualAmounts: AccountAmounts = {
      dana: clampAmount(
        parsed.manualAmounts?.dana ?? DEFAULT_SPLITTER_STATE.manualAmounts.dana
      ),
      livin: clampAmount(
        parsed.manualAmounts?.livin ?? DEFAULT_SPLITTER_STATE.manualAmounts.livin
      ),
      seabank: clampAmount(
        parsed.manualAmounts?.seabank ?? DEFAULT_SPLITTER_STATE.manualAmounts.seabank
      ),
    };
    return { mode, incomingAmount, percentages, manualAmounts };
  } catch {
    return DEFAULT_SPLITTER_STATE;
  }
}

export function saveSplitterState(state: PersistedSplitterState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SPLITTER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
