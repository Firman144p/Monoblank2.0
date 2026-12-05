import {
  AccountAmounts,
  clampAmount,
  MAX_SPLITTER_AMOUNT,
  SPLITTER_ACCOUNTS,
  SplitterAccountId,
} from './moneySplitter';

export type AccountTargetAmounts = Record<SplitterAccountId, number>;

export interface SavingsTargetsState {
  targets: AccountTargetAmounts;
  savedByMonth: Record<string, AccountAmounts>;
}

export interface AccountSavingsProgress {
  saved: number;
  target: number;
  remaining: number;
  surplus: number;
  percentage: number;
  cappedPercentage: number;
  status: 'unset' | 'in_progress' | 'near_goal' | 'achieved';
}

export interface OverallSavingsSummary {
  totalSaved: number;
  totalTarget: number;
  remaining: number;
  percentage: number;
  cappedPercentage: number;
  achievedCount: number;
  activeTargetCount: number;
}

export const SAVINGS_TARGETS_STORAGE_KEY = 'monodesk_savings_targets_v1';

export const DEFAULT_SAVINGS_TARGETS: AccountTargetAmounts = {
  dana: 500_000,
  livin: 1_000_000,
  seabank: 1_500_000,
};

export const EMPTY_ACCOUNT_AMOUNTS: AccountAmounts = {
  dana: 0,
  livin: 0,
  seabank: 0,
};

export const DEFAULT_SAVINGS_STATE: SavingsTargetsState = {
  targets: { ...DEFAULT_SAVINGS_TARGETS },
  savedByMonth: {},
};

const MONTH_KEY_PATTERN = /^\d{4}-\d{2}$/;

function sanitizeAmountsRecord(raw: Partial<AccountAmounts> | undefined, fallback: AccountAmounts): AccountAmounts {
  return {
    dana: clampAmount(typeof raw?.dana === 'number' ? raw.dana : fallback.dana),
    livin: clampAmount(typeof raw?.livin === 'number' ? raw.livin : fallback.livin),
    seabank: clampAmount(typeof raw?.seabank === 'number' ? raw.seabank : fallback.seabank),
  };
}

export function getMonthSavedAmounts(
  state: SavingsTargetsState,
  monthIso: string
): AccountAmounts {
  const entry = state.savedByMonth[monthIso];
  if (!entry) return { ...EMPTY_ACCOUNT_AMOUNTS };
  return sanitizeAmountsRecord(entry, EMPTY_ACCOUNT_AMOUNTS);
}

export function calculateAccountSavingsProgress(
  savedInput: number,
  targetInput: number
): AccountSavingsProgress {
  const saved = clampAmount(savedInput);
  const target = clampAmount(targetInput);

  if (target <= 0) {
    return {
      saved,
      target: 0,
      remaining: 0,
      surplus: 0,
      percentage: 0,
      cappedPercentage: 0,
      status: 'unset',
    };
  }

  const rawPct = Math.round((saved / target) * 100);
  const cappedPercentage = Math.min(100, Math.max(0, rawPct));
  const remaining = Math.max(0, target - saved);
  const surplus = Math.max(0, saved - target);

  const status: AccountSavingsProgress['status'] =
    saved >= target ? 'achieved' : rawPct >= 80 ? 'near_goal' : 'in_progress';

  return {
    saved,
    target,
    remaining,
    surplus,
    percentage: rawPct,
    cappedPercentage,
    status,
  };
}

export function calculateOverallSavingsSummary(
  targets: AccountTargetAmounts,
  monthSaved: AccountAmounts
): OverallSavingsSummary {
  let totalSaved = 0;
  let totalTarget = 0;
  let achievedCount = 0;
  let activeTargetCount = 0;

  for (const account of SPLITTER_ACCOUNTS) {
    const saved = clampAmount(monthSaved[account.id]);
    const target = clampAmount(targets[account.id]);
    totalSaved += saved;
    totalTarget += target;
    if (target > 0) {
      activeTargetCount += 1;
      if (saved >= target) {
        achievedCount += 1;
      }
    }
  }

  const percentage = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
  const cappedPercentage = Math.min(100, Math.max(0, percentage));
  const remaining = Math.max(0, totalTarget - totalSaved);

  return {
    totalSaved,
    totalTarget,
    remaining,
    percentage,
    cappedPercentage,
    achievedCount,
    activeTargetCount,
  };
}

export function updateAccountTarget(
  state: SavingsTargetsState,
  accountId: SplitterAccountId,
  targetAmount: number
): SavingsTargetsState {
  return {
    ...state,
    targets: {
      ...state.targets,
      [accountId]: clampAmount(targetAmount),
    },
  };
}

export function addAccountDeposit(
  state: SavingsTargetsState,
  monthIso: string,
  accountId: SplitterAccountId,
  depositAmount: number
): SavingsTargetsState {
  const safeDelta = clampAmount(depositAmount);
  if (safeDelta <= 0) return state;
  const currentMonth = getMonthSavedAmounts(state, monthIso);
  const nextVal = Math.min(MAX_SPLITTER_AMOUNT, currentMonth[accountId] + safeDelta);
  return {
    ...state,
    savedByMonth: {
      ...state.savedByMonth,
      [monthIso]: {
        ...currentMonth,
        [accountId]: nextVal,
      },
    },
  };
}

export function setAccountSavedAmount(
  state: SavingsTargetsState,
  monthIso: string,
  accountId: SplitterAccountId,
  savedAmount: number
): SavingsTargetsState {
  const currentMonth = getMonthSavedAmounts(state, monthIso);
  return {
    ...state,
    savedByMonth: {
      ...state.savedByMonth,
      [monthIso]: {
        ...currentMonth,
        [accountId]: clampAmount(savedAmount),
      },
    },
  };
}

export function applySplitToMonthSavings(
  state: SavingsTargetsState,
  monthIso: string,
  amounts: AccountAmounts
): SavingsTargetsState {
  const currentMonth = getMonthSavedAmounts(state, monthIso);
  return {
    ...state,
    savedByMonth: {
      ...state.savedByMonth,
      [monthIso]: {
        dana: Math.min(MAX_SPLITTER_AMOUNT, currentMonth.dana + clampAmount(amounts.dana)),
        livin: Math.min(MAX_SPLITTER_AMOUNT, currentMonth.livin + clampAmount(amounts.livin)),
        seabank: Math.min(MAX_SPLITTER_AMOUNT, currentMonth.seabank + clampAmount(amounts.seabank)),
      },
    },
  };
}

export function formatMonthIndonesian(monthIso: string): string {
  if (!MONTH_KEY_PATTERN.test(monthIso)) return monthIso;
  const [yearStr, monthStr] = monthIso.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1, 1);
  if (Number.isNaN(date.getTime())) return monthIso;
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function loadSavingsTargetsState(): SavingsTargetsState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      targets: { ...DEFAULT_SAVINGS_TARGETS },
      savedByMonth: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(SAVINGS_TARGETS_STORAGE_KEY);
    if (!raw) {
      return {
        targets: { ...DEFAULT_SAVINGS_TARGETS },
        savedByMonth: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavingsTargetsState>;
    const targets = sanitizeAmountsRecord(parsed.targets, DEFAULT_SAVINGS_TARGETS);
    const savedByMonth: Record<string, AccountAmounts> = {};
    if (parsed.savedByMonth && typeof parsed.savedByMonth === 'object') {
      for (const [monthKey, amounts] of Object.entries(parsed.savedByMonth)) {
        if (MONTH_KEY_PATTERN.test(monthKey) && amounts && typeof amounts === 'object') {
          savedByMonth[monthKey] = sanitizeAmountsRecord(
            amounts as Partial<AccountAmounts>,
            EMPTY_ACCOUNT_AMOUNTS
          );
        }
      }
    }
    return { targets, savedByMonth };
  } catch {
    return {
      targets: { ...DEFAULT_SAVINGS_TARGETS },
      savedByMonth: {},
    };
  }
}

export function saveSavingsTargetsState(state: SavingsTargetsState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVINGS_TARGETS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
