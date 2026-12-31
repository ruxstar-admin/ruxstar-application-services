import { dayName, lastDays } from '@/features/vendor/lib/earnings';
import type { TrendsFilter } from '@/types/admin';
import type { BusinessModule } from '@/types/business';

/** The console's Growth page. The website has the same words, periods and charts. */

export const GROWTH_PERIODS = [
  { key: '7', label: 'Last 7 days' },
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
  { key: '365', label: 'Last 12 months' },
  { key: 'custom', label: 'Choose dates' },
] as const;
export type GrowthPeriod = (typeof GROWTH_PERIODS)[number]['key'];

export const MOST_DAYS = 366;
/** Longer than this and each point is a week. */
const DAILY_UP_TO = 92;
const DAY_MS = 86_400_000;

/** What someone last looked at, kept on this phone for each account. */
export interface GrowthView {
  period: GrowthPeriod;
  from?: string;
  to?: string;
  module?: BusinessModule;
  city?: string;
}
export const FIRST_VIEW: GrowthView = { period: '30' };

/** What to ask for, or what is wrong with the chosen dates. */
export function growthQuery(view: GrowthView, now = new Date()): { query?: TrendsFilter; problem?: string } {
  const { from, to } = view.period === 'custom' ? view : lastDays(Number(view.period), now);
  if (!from || !to) return { problem: 'Choose both dates.' };
  if (from > to) return { problem: 'The end date is before the start date.' };
  if ((Date.parse(to) - Date.parse(from)) / DAY_MS + 1 > MOST_DAYS) return { problem: 'Choose at most a year.' };
  return { query: { from, to, ...(view.module ? { module: view.module } : {}), ...(view.city ? { city: view.city } : {}) } };
}

/** One point for each day, or for each week of a long range. The first week may be short, so the last one is always whole. */
export function pointsOf(days: string[]): { label: string; at: number[] }[] {
  if (days.length <= DAILY_UP_TO) return days.map((day, i) => ({ label: dayName(day), at: [i] }));
  const out: { label: string; at: number[] }[] = [];
  for (let end = days.length; end > 0; end -= 7) {
    const start = Math.max(0, end - 7);
    const at = Array.from({ length: end - start }, (_, i) => start + i);
    out.unshift({ label: at.length === 1 ? dayName(days[start]!) : `${dayName(days[start]!)} to ${dayName(days[end - 1]!)}`, at });
  }
  return out;
}

export const sumAt = (values: number[], at: number[]) => at.reduce((sum, i) => sum + (values[i] ?? 0), 0);

export const cityLabel = (city: string) => city.replace(/\b\w/g, (l) => l.toUpperCase());
