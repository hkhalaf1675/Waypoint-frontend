'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { CalendarOccurrence } from '@/lib/api-types';
import { Button, Card, EmptyState, Input, PageHeader } from '@/components/ui';
import { LtrDate, LtrDateRange } from '@/components/ltr-date';
import { useConfirm } from '@/components/confirm-dialog';

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function localDateValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function CalendarPage() {
  const t = useTranslations('calendar');
  const locale = useLocale();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [view, setView] = useState<'week' | 'month'>('week');
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [repeat, setRepeat] = useState<'none' | 'DAILY' | 'WEEKLY' | 'MONTHLY'>('none');
  const [reminder, setReminder] = useState('60');

  const rangeStart = view === 'week'
    ? startOfWeek(anchorDate)
    : startOfWeek(new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1));
  const rangeEnd = addDays(rangeStart, view === 'week' ? 7 : 42);
  const rangeDays = Array.from({ length: view === 'week' ? 7 : 42 }, (_, i) => addDays(rangeStart, i));

  const { data: occurrences, isLoading, isError } = useQuery<CalendarOccurrence[]>({
    queryKey: ['calendar-events', rangeStart.toISOString(), rangeEnd.toISOString()],
    queryFn: () =>
      apiFetch<CalendarOccurrence[]>(
        `/calendar-events?from=${rangeStart.toISOString()}&to=${rangeEnd.toISOString()}`,
      ),
  });

  const createEvent = useMutation({
    mutationFn: () =>
      apiFetch('/calendar-events', {
        method: 'POST',
        body: {
          title: title.trim(),
          startsAt: new Date(startsAt).toISOString(),
          reminderOffsets: reminder === 'none' ? [] : [Number(reminder)],
          ...(repeat === 'none' ? {} : {
            recurrenceRule: `DTSTART:${new Date(startsAt).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}\nRRULE:FREQ=${repeat}`,
          }),
        },
      }),
    onSuccess: () => {
      setTitle('');
      setStartsAt('');
      setRepeat('none');
      setReminder('60');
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
  const occurrencesByDay = new Map<string, typeof sorted>();
  for (const occurrence of sorted) {
    const key = localDateValue(new Date(occurrence.occursAt));
    occurrencesByDay.set(key, [...(occurrencesByDay.get(key) ?? []), occurrence]);
  }
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(addDays(rangeStart, index)),
  );

  return (
    <div className="app-workspace max-w-7xl">
      <PageHeader
        title={t('title')}
        description={
          <LtrDateRange start={rangeStart} end={rangeEnd} options={{ year: 'numeric', month: '2-digit', day: '2-digit' }} />
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="calendar-jump">{t('jumpToDate')}</label>
            <input id="calendar-jump" type="date" value={localDateValue(anchorDate)} onChange={(e) => { if (e.target.value) { const [year, month, day] = e.target.value.split('-').map(Number); setAnchorDate(new Date(year, month - 1, day)); } }} className="min-h-10 rounded-[var(--radius-input)] border border-rule bg-paper px-2 text-sm text-print" />
            <Button
              variant="outline"
              aria-label={view === 'week' ? t('previousWeekLabel') : t('previousMonthLabel')}
              className="min-h-9 px-3 text-sm"
              onClick={() => setAnchorDate((d) => view === 'week' ? addDays(d, -7) : new Date(d.getFullYear(), d.getMonth() - 1, 1))}
            >
              {t('prev')}
            </Button>
            <Button
              variant="outline"
              aria-label={view === 'week' ? t('nextWeekLabel') : t('nextMonthLabel')}
              className="min-h-9 px-3 text-sm"
              onClick={() => setAnchorDate((d) => view === 'week' ? addDays(d, 7) : new Date(d.getFullYear(), d.getMonth() + 1, 1))}
            >
              {t('next')}
            </Button>
            <Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={() => setAnchorDate(new Date())}>
              {t('today')}
            </Button>
            <div className="ms-auto flex rounded-[var(--radius-input)] border border-rule p-0.5" role="group" aria-label={t('viewLabel')}>
              <Button type="button" variant={view === 'week' ? 'outline' : 'ghost'} aria-pressed={view === 'week'} className="min-h-9 px-3 text-sm" onClick={() => setView('week')}>{t('week')}</Button>
              <Button type="button" variant={view === 'month' ? 'outline' : 'ghost'} aria-pressed={view === 'month'} className="min-h-9 px-3 text-sm" onClick={() => setView('month')}>{t('month')}</Button>
            </div>
          </div>
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim() && startsAt) createEvent.mutate();
        }}
        className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap"
      >
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('placeholder')}
          aria-label={t('placeholder')}
          className="min-w-0 flex-1"
        />
        <label className="sr-only" htmlFor="calendar-repeat">{t('repeatLabel')}</label>
        <select id="calendar-repeat" className="min-h-11 rounded-[var(--radius-input)] border border-rule bg-paper px-3 text-sm text-print" value={repeat} onChange={(e) => setRepeat(e.target.value as typeof repeat)}>
          <option value="none">{t('repeatNone')}</option>
          <option value="DAILY">{t('repeatDaily')}</option>
          <option value="WEEKLY">{t('repeatWeekly')}</option>
          <option value="MONTHLY">{t('repeatMonthly')}</option>
        </select>
        <label className="sr-only" htmlFor="calendar-reminder">{t('reminderLabel')}</label>
        <select id="calendar-reminder" className="min-h-11 rounded-[var(--radius-input)] border border-rule bg-paper px-3 text-sm text-print" value={reminder} onChange={(e) => setReminder(e.target.value)}>
          <option value="none">{t('reminderNone')}</option>
          <option value="5">{t('reminder5')}</option>
          <option value="15">{t('reminder15')}</option>
          <option value="60">{t('reminder60')}</option>
          <option value="1440">{t('reminder1440')}</option>
        </select>
        <Input
          type="datetime-local"
          aria-label={t('dateTimeLabel')}
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          className="w-full sm:w-56 sm:shrink-0"
        />
        <Button type="submit" variant="accent" disabled={createEvent.isPending}>
          {t('add')}
        </Button>
      </form>
      {repeat !== 'none' && <p className="mt-2 text-xs text-muted">{t('recurringReminderNote')}</p>}

      <p className="mt-2 min-h-5 text-sm text-muted" role="status" aria-live="polite">
        {createEvent.isSuccess || removeEvent.isSuccess ? t('actionSaved') : ''}
      </p>
      {(createEvent.isError || removeEvent.isError) && (
        <p className="mt-2 text-sm text-error" role="alert">{t('actionFailed')}</p>
      )}

      {isError ? (
        <p className="mt-6 text-sm text-error" role="alert">{t('loadError')}</p>
      ) : isLoading ? (
        <p className="mt-6 text-sm text-muted">{t('loading')}</p>
      ) : (
          view === 'week' ? <Card className={`mt-6 ${sorted.length ? 'divide-y divide-rule' : 'max-w-2xl'}`}>
          {sorted.length === 0 ? <EmptyState>{t('empty')}</EmptyState> : sorted.map(({ event, occursAt }) => (
            <div key={`${event.id}-${occursAt}`} className="app-list-row flex items-center gap-3 px-4 py-3.5">
              <div className="flex-1">
                <p className="text-print">{event.title}</p>
                <p className="font-outlier text-sm text-muted">
                  <LtrDate
                    value={new Date(occursAt)}
                    options={{ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }}
                  />
                </p>
              </div>
              <Button type="button" variant="destructive" className="min-h-10 px-3" onClick={() => confirmRemoveEvent(event)}>
                {t('remove')}
              </Button>
            </div>
          ))}
          </Card> : <div className="mt-6 overflow-hidden rounded-[var(--radius-card)] border border-rule bg-paper">
            <div className="grid grid-cols-7 border-b border-rule bg-paper-2">
              {weekdays.map((day, index) => <p key={`${day}-${index}`} className="px-1 py-2 text-center text-xs text-muted">{day}</p>)}
            </div>
            <div className="grid grid-cols-7">
              {rangeDays.map((day) => {
                const dayKey = localDateValue(day);
                const dayEvents = occurrencesByDay.get(dayKey) ?? [];
                const inMonth = day.getMonth() === anchorDate.getMonth();
                return <button key={dayKey} type="button" onClick={() => { setAnchorDate(day); setView('week'); }} className={`min-h-20 border-b border-e border-rule p-1 text-start transition-colors duration-[var(--dur-short)] hover:bg-paper-2 sm:min-h-24 ${inMonth ? 'text-print' : 'text-muted'}`} aria-label={t('openDay', { date: new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(day) })}>
                  <span className="font-outlier text-xs">{new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(day)}</span>
                  {dayEvents.slice(0, 2).map(({ event }, index) => <span key={`${event.id}-${index}`} className="mt-1 block truncate rounded bg-paper-3 px-1 py-0.5 text-[10px]">{event.title}</span>)}
                  {dayEvents.length > 2 && <span className="block text-[10px] text-muted">{t('moreEvents', { count: dayEvents.length - 2 })}</span>}
                </button>;
              })}
            </div>
            {sorted.length === 0 && <p className="border-t border-rule px-4 py-3 text-center text-sm text-muted">{t('empty')}</p>}
          </div>
      )}
    </div>
  );
}
