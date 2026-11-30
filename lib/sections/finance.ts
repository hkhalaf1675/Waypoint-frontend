import type { SectionEntry, SectionField } from '@/lib/api-types';

/**
 * Mirrors the backend's FINANCE_RESERVED_KEYS (Waypoint-backend/src/modules/sections/
 * dto/sections.schemas.ts) by hand -- same hand-synced convention as the rest of this
 * file's neighbors (field-schema.ts etc). A `kind: 'finance'` section always has
 * `date`/`amount`; `flow` is present only when it tracks both income and outcome --
 * that presence/absence IS the single-vs-dual-flow state, there is no separate flag.
 */
export const FINANCE_RESERVED_KEYS = ['date', 'amount', 'flow'] as const;

export type Granularity = 'day' | 'month' | 'year';

export interface FinanceTotals {
  income: number;
  outcome: number;
  net: number;
}

export interface FinanceGroup {
  key: string;
  date: Date;
  entries: SectionEntry[];
  totals: FinanceTotals;
}

export function hasFlowField(fields: SectionField[]): boolean {
  return fields.some((f) => f.key === 'flow');
}

/** Buckets by UTC calendar date, never local time -- a `date`-type field carries no
 * time-of-day meaning, so the browser's timezone must never shift which day/month/
 * year an entry lands in. */
export function bucketKey(dateValue: unknown, granularity: Granularity): string {
  const d = new Date(dateValue as string | number | Date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  if (granularity === 'year') return `${year}`;
  if (granularity === 'month') return `${year}-${month}`;
  return `${year}-${month}-${day}`;
}

/** The single, isolated place the income/outcome sign convention lives: amounts are
 * always entered as a positive number (confirmed with the user) -- the `flow` tag
 * alone determines whether an entry adds to or subtracts from a group's total. If
 * that convention ever changes (e.g. outcomes entered as literal negative numbers),
 * this is the only function that needs to change. */
function signedAmount(entry: SectionEntry, hasFlow: boolean): number {
  const amount = Number(entry.data.amount ?? 0);
  if (!hasFlow) return amount;
  return entry.data.flow === 'outcome' ? -amount : amount;
}

export function groupFinanceEntries(
  entries: SectionEntry[],
  granularity: Granularity,
  hasFlow: boolean,
): FinanceGroup[] {
  const groups = new Map<string, FinanceGroup>();

  for (const entry of entries) {
    const key = bucketKey(entry.data.date, granularity);
    let group = groups.get(key);
    if (!group) {
      group = { key, date: new Date(entry.data.date as string), entries: [], totals: { income: 0, outcome: 0, net: 0 } };
      groups.set(key, group);
    }
    group.entries.push(entry);

    const signed = signedAmount(entry, hasFlow);
    if (!hasFlow || signed >= 0) {
      group.totals.income += Math.abs(signed);
    } else {
      group.totals.outcome += Math.abs(signed);
    }
    group.totals.net += signed;
  }

  return [...groups.values()].sort((a, b) => b.key.localeCompare(a.key));
}
