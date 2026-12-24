import { format, parseISO } from 'date-fns';

export function formatCurrency(
  amount: number,
  currency = 'USD',
  options?: { compact?: boolean; signed?: boolean }
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const maxFrac = currency === 'JPY' ? 0 : 2;
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: options?.compact ? 'compact' : 'standard',
    minimumFractionDigits: options?.compact ? 0 : maxFrac,
    maximumFractionDigits: options?.compact ? 1 : maxFrac,
  });

  if (options?.signed && safeAmount > 0) {
    return `+${formatter.format(safeAmount)}`;
  }
  return formatter.format(safeAmount);
}

export function formatDateShort(dateStr: string): string {
  try {
    const clean = dateStr.length >= 10 ? dateStr.slice(0, 10) : dateStr;
    return format(parseISO(clean), 'MMM d, yyyy');
  } catch {
    return dateStr;
  }
}

export function formatDateCompact(dateStr: string): string {
  try {
    const clean = dateStr.length >= 10 ? dateStr.slice(0, 10) : dateStr;
    return format(parseISO(clean), 'MMM d');
  } catch {
    return dateStr;
  }
}

export function formatMonthLabel(month: number, year: number): string {
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function csvCell(value: unknown): string {
  const str = String(value ?? '');
  // Neutralize spreadsheet formula injection characters
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
