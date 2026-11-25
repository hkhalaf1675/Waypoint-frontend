'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { CalendarOccurrence } from '@/lib/api-types';
import { Button, Card, Input, PageHeader } from '@/components/ui';
import { LtrDate, LtrDateRange } from '@/components/ltr-date';

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

/**
 * A 7-day agenda list, not a month-grid calendar widget (react-big-calendar et al.) --
 * a deliberate scope cut for this pass. It covers the functional requirement (see
 * upcoming events, add one) without the extra dependency weight; a real grid view is a
 * reasonable follow-up once the product needs it.
 */
export default function CalendarPage() {
  const t = useTranslations('calendar');
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const { data: occurrences, isLoading } = useQuery<CalendarOccurrence[]>({
    queryKey: ['calendar-events', weekStart.toISOString()],
    queryFn: () =>
      apiFetch<CalendarOccurrence[]>(
        `/calendar-events?from=${weekStart.toISOString()}&to=${weekEnd.toISOString()}`,
      ),
  });

  const createEvent = useMutation({
    mutationFn: () =>
      apiFetch('/calendar-events', {
        method: 'POST',
        body: { title, startsAt: new Date(startsAt).toISOString(), reminderOffsets: [60] },
      }),
    onSuccess: () => {
      setTitle('');
      setStartsAt('');
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
    },
  });

  const sorted = [...(occurrences ?? [])].sort(
    (a, b) => new Date(a.occursAt).getTime() - new Date(b.occursAt).getTime(),
  );

  return (
    <div className="max-w-2xl">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={
          <LtrDateRange start={weekStart} end={weekEnd} options={{ year: 'numeric', month: '2-digit', day: '2-digit' }} />
        }
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="px-3 py-1.5 text-xs"
              onClick={() => setWeekStart((d) => new Date(d.getTime() - 7 * 86400000))}
            >
              <span className="inline-block rtl:-scale-x-100">←</span> {t('prev')}
            </Button>
            <Button
              variant="outline"
              className="px-3 py-1.5 text-xs"
              onClick={() => setWeekStart((d) => new Date(d.getTime() + 7 * 86400000))}
            >
              {t('next')} <span className="inline-block rtl:-scale-x-100">→</span>
            </Button>
          </div>
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim() && startsAt) createEvent.mutate();
        }}
        className="mt-6 flex gap-2"
      >
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('placeholder')}
          className="min-w-0 flex-1"
        />
        <Input
          type="datetime-local"
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          className="w-56 shrink-0"
        />
        <Button type="submit" variant="accent" disabled={createEvent.isPending}>
          {t('add')}
        </Button>
      </form>

      {isLoading ? (
        <p className="mt-6 font-mono text-sm text-ink-faint">{t('loading')}</p>
      ) : (
        <Card className="mt-6 divide-y divide-line">
          {sorted.map(({ event, occursAt }) => (
            <div key={`${event.id}-${occursAt}`} className="px-4 py-3.5">
              <p className="text-ink">{event.title}</p>
              <p className="font-mono text-xs text-ink-soft">
                <LtrDate
                  value={new Date(occursAt)}
                  options={{ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }}
                />
              </p>
            </div>
          ))}
          {sorted.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-ink-soft">{t('empty')}</p>
          )}
        </Card>
      )}
    </div>
  );
}
