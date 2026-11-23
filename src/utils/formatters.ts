export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatCompactIDR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  return formatIDR(amount);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

export function formatIndonesianDate(isoDateOrTimestamp: string | number): string {
  const date = typeof isoDateOrTimestamp === 'number' ? new Date(isoDateOrTimestamp) : new Date(isoDateOrTimestamp);
  if (Number.isNaN(date.getTime())) return String(isoDateOrTimestamp);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function formatTimeRange(startIso: string, endIso: string, allDay: boolean): string {
  if (allDay) return 'Sepanjang hari';
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return startIso;
  const fmt = (d: Date) =>
    d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  return Number.isNaN(end.getTime()) ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export const BLUEPRINT_LIMITS = {
  NOTE_TITLE_MAX: 160,
  NOTE_CONTENT_MAX: 8000,
  ROUTINE_TITLE_MAX: 160,
  ROUTINE_DATES_MAX: 90,
  PROJECT_TITLE_MAX: 160,
  PROJECT_DESC_MAX: 1000,
  FINANCE_CAT_MAX: 60,
  FINANCE_NOTE_MAX: 240,
  FINANCE_AMOUNT_MAX: 100_000_000_000,
} as const;

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Makan & Minum',
  'Transportasi',
  'Tagihan & Internet',
  'Belanja Harian',
  'Pendidikan & Alat',
  'Hiburan',
  'Lainnya',
] as const;

export const DEFAULT_INCOME_CATEGORIES = [
  'Gaji & Honor',
  'Freelance / Proyek',
  'Beasiswa / Tunjangan',
  'Lainnya',
] as const;
