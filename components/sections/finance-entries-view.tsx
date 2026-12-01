'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { SectionEntry, SectionField } from '@/lib/api-types';
import { Badge, Button, Card } from '@/components/ui';
import { LtrDate } from '@/components/ltr-date';
import { groupFinanceEntries, hasFlowField, type FinanceGroup, type Granularity } from '@/lib/sections/finance';
import { FinanceEntryList } from './finance-entry-list';

const GRANULARITIES: Granularity[] = ['day', 'month', 'year'];

function dateOptionsFor(granularity: Granularity): Intl.DateTimeFormatOptions {
  if (granularity === 'year') return { year: 'numeric' };
  if (granularity === 'month') return { year: 'numeric', month: 'long' };
  return { year: 'numeric', month: 'short', day: '2-digit' };
}

/** "+ Add entry" inside a month/year bucket has no single exact date to prefill --
 * use the first day of that period and leave the date input editable. A day bucket
 * has exactly one date, so prefill it exactly. */
function representativeDateIso(group: FinanceGroup, granularity: Granularity): string {
  const d = group.date;
  if (granularity === 'day') return d.toISOString().slice(0, 10);
  const month = granularity === 'month' ? d.getUTCMonth() : 0;
  return new Date(Date.UTC(d.getUTCFullYear(), month, 1)).toISOString().slice(0, 10);
}

export function FinanceEntriesView({
  sectionId,
  fields,
  entries,
}: {
  sectionId: string;
  fields: SectionField[];
  entries: SectionEntry[];
}) {
  const t = useTranslations('financeSection');
  const [granularity, setGranularity] = useState<Granularity>('day');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const hasFlow = hasFlowField(fields);

  const groups = useMemo(
    () => groupFinanceEntries(entries, granularity, hasFlow),
    [entries, granularity, hasFlow],
  );
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  return (
    <div>
      <div className="mt-10 flex items-center justify-between">
        <h2 className="text-sm text-muted">{t('entries')}</h2>
        <div className="flex gap-1">
          {GRANULARITIES.map((g) => (
            <Button
              key={g}
              type="button"
              variant={granularity === g ? 'primary' : 'outline'}
              className="min-h-0 px-3 py-1.5 text-xs"
              onClick={() => {
                setGranularity(g);
                setExpandedKey(null);
              }}
            >
              {t(`granularity${g.charAt(0).toUpperCase()}${g.slice(1)}` as 'granularityDay' | 'granularityMonth' | 'granularityYear')}
            </Button>
          ))}
        </div>
      </div>

      {/* Always-visible, not tied to any existing date group -- otherwise a section
          with zero entries (or one where today's date has no group yet) has no way
          to add the first one at all. Defaults to today; the date stays editable. */}
      <div className="mt-3">
        <FinanceEntryList sectionId={sectionId} fields={fields} entries={[]} defaultDateIso={todayIso} />
      </div>

      <Card className="mt-3 divide-y divide-rule">
        {groups.map((group) => {
          const isExpanded = expandedKey === group.key;
          return (
            <div key={group.key}>
              <button
                type="button"
                onClick={() => setExpandedKey(isExpanded ? null : group.key)}
                className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-paper-2"
              >
                <span className="text-ink">
                  <LtrDate value={group.date} options={dateOptionsFor(granularity)} />
                </span>
                <span className="flex items-center gap-2">
                  {hasFlow ? (
                    <>
                      <Badge tone="success">
                        {t('totalIncome')} <span dir="ltr" className="font-outlier">{group.totals.income.toFixed(2)}</span>
                      </Badge>
                      <Badge tone="warning">
                        {t('totalOutcome')} <span dir="ltr" className="font-outlier">{group.totals.outcome.toFixed(2)}</span>
                      </Badge>
                      <Badge tone="neutral">
                        {t('totalNet')} <span dir="ltr" className="font-outlier">{group.totals.net.toFixed(2)}</span>
                      </Badge>
                    </>
                  ) : (
                    <Badge tone="success">
                      <span dir="ltr" className="font-outlier">{group.totals.income.toFixed(2)}</span>
                    </Badge>
                  )}
                  <span className="text-xs text-muted">{isExpanded ? '▲' : '▼'}</span>
                </span>
              </button>
              {isExpanded && (
                <div className="border-t border-rule bg-paper-2 px-4 py-4">
                  <FinanceEntryList
                    sectionId={sectionId}
                    fields={fields}
                    entries={group.entries}
                    defaultDateIso={representativeDateIso(group, granularity)}
                  />
                </div>
              )}
            </div>
          );
        })}
        {groups.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">{t('noEntries')}</p>}
      </Card>
    </div>
  );
}
