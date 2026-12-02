import type { SectionEntry } from '@/lib/api-types';

export const DATE_FILTER_PRESETS = ['all', 'week', 'month', 'year', 'custom'] as const;
export type DateFilterPreset = (typeof DATE_FILTER_PRESETS)[number];

export interface DateFilter {
  preset: DateFilterPreset;
  /** Only meaningful for `preset: 'custom'`; plain `yyyy-mm-dd` strings from an
   * `<input type="date">`. Either may be omitted for an open-ended range. */
  from?: string;
  to?: string;
}

/** Same UTC-day convention as lib/sections/finance.ts#bucketKey -- a `date`-type
 * field carries no time-of-day meaning, so the browser's timezone must never shift
 * which calendar day an entry falls on. */
function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function currentWeekRange(now: Date): [Date, Date] {
  const start = startOfUtcDay(now);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // Sunday start
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  return [start, end];
}

function currentMonthRange(now: Date): [Date, Date] {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return [start, end];
}

function currentYearRange(now: Date): [Date, Date] {
  const start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear() + 1, 0, 1));
  return [start, end];
}

/** Narrows `entries` to those whose `dateFieldKey` value falls inside `filter`'s
 * window. `'all'` is a no-op; `week`/`month`/`year` are the *current* calendar
 * period, anchored on `new Date()` at call time; `'custom'` uses `from`/`to`
 * (either open-ended), the end date inclusive. */
export function filterEntriesByDate(entries: SectionEntry[], dateFieldKey: string, filter: DateFilter): SectionEntry[] {
  if (filter.preset === 'all') return entries;

  let start: Date | null = null;
  let end: Date | null = null; // exclusive
  const now = new Date();
  if (filter.preset === 'week') [start, end] = currentWeekRange(now);
  else if (filter.preset === 'month') [start, end] = currentMonthRange(now);
  else if (filter.preset === 'year') [start, end] = currentYearRange(now);
  else if (filter.preset === 'custom') {
    start = filter.from ? startOfUtcDay(new Date(filter.from)) : null;
    if (filter.to) {
      end = startOfUtcDay(new Date(filter.to));
      end.setUTCDate(end.getUTCDate() + 1); // inclusive of the "to" day itself
    }
  }

  return entries.filter((entry) => {
    const raw = entry.data[dateFieldKey];
    if (raw === undefined || raw === null || raw === '') return false;
    const value = new Date(raw as string).getTime();
    if (Number.isNaN(value)) return false;
    if (start && value < start.getTime()) return false;
    if (end && value >= end.getTime()) return false;
    return true;
  });
}
