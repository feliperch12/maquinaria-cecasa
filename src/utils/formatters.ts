const MONTH_SHORT_NAMES_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

export function formatCurrencyMXN(value: number, showSuffix = true): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
  return showSuffix ? `${formatted} MXN` : formatted;
}

export function formatCurrencyExactMXN(value: number, showSuffix = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return showSuffix ? `${formatted} MXN` : formatted;
}

export function formatNumber(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatLiters(value: number, decimals = 1): string {
  return `${formatNumber(value, decimals)} L`;
}

export function formatKm(value: number): string {
  return `${formatNumber(Math.round(value), 0)} km`;
}

export function formatPercent(value: number | null, decimals = 1): string {
  if (value === null || !Number.isFinite(value)) {
    return '—';
  }
  return `${formatNumber(value, decimals)}%`;
}

export function formatShortDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) {
    return isoDate || '—';
  }
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = match[3];
  const monthLabel = MONTH_SHORT_NAMES_ES[monthIdx];
  if (!monthLabel || Number.isNaN(year)) {
    return isoDate;
  }
  return `${day} ${monthLabel} ${year}`;
}

export function formatMonthKey(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) {
    return monthKey;
  }
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const monthLabel = MONTH_SHORT_NAMES_ES[monthIdx];
  if (!monthLabel) {
    return monthKey;
  }
  return `${monthLabel} ${year}`;
}
