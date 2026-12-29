import { Group } from '@/types/api';

export type ThemeMode = 'LIGHT' | 'DARK';

export interface LifeTheme {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  /** Solid block behind the main figure of a screen */
  hero: string;
  onHero: string;
  onHeroMuted: string;
  accent: string;
  onAccent: string;
  mint: string;
  mintSoft: string;
  amber: string;
  amberSoft: string;
  red: string;
  redSoft: string;
}

export const LIGHT_THEME: LifeTheme = {
  mode: 'LIGHT',
  bg: '#F4F7FB',
  surface: '#FFFFFF',
  surfaceElevated: '#E9EFF8',
  border: '#DBE3EE',
  text: '#0E1B2E',
  textMuted: '#54647A',
  primary: '#1459C7',
  onPrimary: '#FFFFFF',
  primarySoft: '#E1ECFD',
  hero: '#0F3F91',
  onHero: '#FFFFFF',
  onHeroMuted: '#C3D7F8',
  accent: '#FFC53D',
  onAccent: '#2E2000',
  mint: '#14795A',
  mintSoft: '#DCF3E8',
  amber: '#8F5700',
  amberSoft: '#FDEFD0',
  red: '#BC2B2B',
  redSoft: '#FBE4E2',
};

export const DARK_THEME: LifeTheme = {
  mode: 'DARK',
  bg: '#0B1018',
  surface: '#151C28',
  surfaceElevated: '#212B3B',
  border: '#2B3547',
  text: '#F1F5FB',
  textMuted: '#9DABBF',
  primary: '#82B4FF',
  onPrimary: '#06224F',
  primarySoft: '#1A2E50',
  hero: '#1B55B8',
  onHero: '#FFFFFF',
  onHeroMuted: '#D0E1FF',
  accent: '#FFCB52',
  onAccent: '#2E2000',
  mint: '#5FDDA5',
  mintSoft: '#17362B',
  amber: '#FFCB66',
  amberSoft: '#3A2E14',
  red: '#FF8F8F',
  redSoft: '#432329',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Device-local YYYY-MM-DD. toISOString() is UTC, which is still yesterday in India before 05:30. */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight of a YYYY-MM-DD date. new Date(iso) would read it as UTC. */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseLocalDate(iso);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

/** "Today", "Tomorrow", "Yesterday", otherwise "Mon, 21 Dec" (with the year when it is not this one). */
export function dayLabel(iso: string): string {
  const today = localDate();
  if (iso === today) return 'Today';
  if (iso === addDays(today, 1)) return 'Tomorrow';
  if (iso === addDays(today, -1)) return 'Yesterday';
  return parseLocalDate(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  });
}

export function timeLabel(d: Date): string {
  return `${d.getHours() % 12 || 12}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
}

const SPECIAL_LABELS: Record<string, string> = { OTT: 'OTT', LOAN_EMI: 'Loan EMI' };

/** "CREDIT_CARD" -> "Credit card" */
export function enumLabel(value: string): string {
  return SPECIAL_LABELS[value] ?? value[0].toUpperCase() + value.slice(1).toLowerCase().replace(/_/g, ' ');
}

/** A positive number with at most two decimals, as the API requires. */
export function validAmount(text: string): boolean {
  return /^\d{1,12}(\.\d{1,2})?$/.test(text.trim()) && Number(text) > 0;
}

/** Whole days from today until a YYYY-MM-DD date; negative when it has passed. */
export function daysUntil(iso: string): number {
  return Math.round((Date.parse(iso) - Date.parse(localDate())) / 86_400_000);
}

/** "45 min", "2 h 5 min" */
export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  return h === 0 ? `${minutes} min` : `${h} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : `${currency} `;
  return `${symbol}${amount.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** "5 days left", "Starts today", "On now" or "Finished" */
export function countdownLabel({ startDate, endDate }: Pick<Group, 'startDate' | 'endDate'>): string {
  if (!startDate) return '';
  const days = daysUntil(startDate);
  if (days > 0) return `${days} ${days === 1 ? 'day' : 'days'} left`;
  if (days === 0) return 'Starts today';
  return daysUntil(endDate ?? startDate) >= 0 ? 'On now' : 'Finished';
}

export function balanceLabel(group: Group): string {
  const mine = group.members.find((m) => m.me)?.balance ?? 0;
  if (mine === 0) return group.debts.length > 0 ? 'You are settled up' : group.total > 0 ? 'All settled up' : 'No costs yet';
  return mine > 0 ? `You get back ${formatCurrency(mine, group.currency)}` : `You owe ${formatCurrency(-mine, group.currency)}`;
}
