'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { CalendarOccurrence } from '@/lib/api-types';
import { Button, Card, Input, PageHeader } from '@/components/ui';
import { LtrDate, LtrDateRange } from '@/components/ltr-date';
import { useConfirm } from '@/components/confirm-dialog';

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
  const confirm = useConfirm();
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

  const removeEvent = useMutation({
    mutationFn: (eventId: string) => apiFetch(`/calendar-events/${eventId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['calendar-events'] }),
  });

  async function confirmRemoveEvent(event: CalendarOccurrence['event']) {
    const message = event.recurrenceRule
      ? t('removeRecurringConfirm', { title: event.title })
      : t('removeConfirm', { title: event.title });
    if (await confirm(message)) {
      removeEvent.mutate(event.id);
    }
  }

  const sorted = [...(occurrences ?? [])].sort(
    (a, b) => new Date(a.occursAt).getTime() - new Date(b.occursAt).getTime(),
  );

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={t('title')}
        description={
          <LtrDateRange start={weekStart} end={weekEnd} options={{ year: 'numeric', month: '2-digit', day: '2-digit' }} />
        }
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="min-h-9 px-3 text-sm"
              onClick={() => setWeekStart((d) => new Date(d.getTime() - 7 * 86400000))}
            >
              {t('prev')}
            </Button>
            <Button
              variant="outline"
              className="min-h-9 px-3 text-sm"
              onClick={() => setWeekStart((d) => new Date(d.getTime() + 7 * 86400000))}
            >
              {t('next')}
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
        <p className="mt-6 text-sm text-muted">{t('loading')}</p>
      ) : (
        <Card className="mt-6 divide-y divide-rule">
          {sorted.map(({ event, occursAt }) => (
            <div key={`${event.id}-${occursAt}`} className="flex items-center gap-3 px-4 py-3.5">
              <div className="flex-1">
                <p className="text-print">{event.title}</p>
                <p className="font-outlier text-sm text-muted">
                  <LtrDate
                    value={new Date(occursAt)}
                    options={{ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }}
                  />
                </p>
              </div>
              <Button type="button" variant="destructive" onClick={() => confirmRemoveEvent(event)}>
                {t('remove')}
              </Button>
            </div>
          ))}
          {sorted.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted">{t('empty')}</p>
          )}
        </Card>
      )}
    </div>
  );
}
