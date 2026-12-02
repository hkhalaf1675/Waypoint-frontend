'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { SectionEntry, SectionField } from '@/lib/api-types';
import { Card } from '@/components/ui';
import { LtrDate } from '@/components/ltr-date';
import { bucketKey } from '@/lib/sections/finance';
import { DateGroupedEntryList } from './date-grouped-entry-list';

interface DateGroup {
  key: string;
  date: Date;
  entries: SectionEntry[];
}

/** One row per exact calendar day that has entries, click to expand -- the generic
 * counterpart to Finance's FinanceEntriesView, minus the Day/Month/Year toggle (this
 * is always exact-day) and minus any per-field sums in the bucket row itself (the
 * user's own instruction: a bucket row only ever shows the date and how many entries
 * it has; the section-wide totals/Operations live outside this component, driven by
 * whatever `entries` this was given -- already date-range-filtered by the caller). */
export function DateGroupedEntriesView({
  sectionId,
  fields,
  entries,
  dateFieldKey,
}: {
  sectionId: string;
  fields: SectionField[];
  entries: SectionEntry[];
  dateFieldKey: string;
}) {
  const t = useTranslations('sectionDetail');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const groups = useMemo<DateGroup[]>(() => {
    const map = new Map<string, DateGroup>();
    for (const entry of entries) {
      const raw = entry.data[dateFieldKey];
      if (raw === undefined || raw === null || raw === '') continue;
      const key = bucketKey(raw, 'day');
      let group = map.get(key);
      if (!group) {
        group = { key, date: new Date(raw as string), entries: [] };
        map.set(key, group);
      }
      group.entries.push(entry);
    }
    return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
  }, [entries, dateFieldKey]);

  return (
    <div>
      {/* No standalone "add entry" form here -- the page already has one above this
          component (unconditional for every non-finance section, grouped or not), so
          a second one here would just duplicate it. Adding to a specific day happens
          by expanding that day's bucket below. */}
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
                  <LtrDate value={group.date} options={{ year: 'numeric', month: 'short', day: '2-digit' }} />
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-sm text-muted">{t('entryCount', { count: group.entries.length })}</span>
                  <span className="text-xs text-muted">{isExpanded ? '▲' : '▼'}</span>
                </span>
              </button>
              {isExpanded && (
                <div className="border-t border-rule bg-paper-2 px-4 py-4">
                  <DateGroupedEntryList
                    sectionId={sectionId}
                    fields={fields}
                    entries={group.entries}
                    defaultDateIso={group.key}
                    dateFieldKey={dateFieldKey}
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
