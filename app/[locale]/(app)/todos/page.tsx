'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Todo } from '@/lib/api-types';
import { Button, Card, Input, PageHeader } from '@/components/ui';
import { LtrDate } from '@/components/ltr-date';
import { useConfirm } from '@/components/confirm-dialog';

export default function TodosPage() {
  const t = useTranslations('todos');
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');

  const { data: todos, isLoading, isError } = useQuery<Todo[]>({
    queryKey: ['todos'],
    queryFn: () => apiFetch<Todo[]>('/todos'),
  });

  const createTodo = useMutation({
    mutationFn: () =>
      apiFetch<Todo>('/todos', {
        method: 'POST',
        body: { title, dueAt: dueAt ? new Date(dueAt).toISOString() : undefined },
      }),
    onSuccess: () => {
      setTitle('');
      setDueAt('');
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  const toggleDone = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      apiFetch<Todo>(`/todos/${id}`, { method: 'PATCH', body: { done } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos'] }),
  });

  const removeTodo = useMutation({
    mutationFn: (id: string) => apiFetch(`/todos/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos'] }),
  });

  async function confirmRemove(todo: Todo) {
    if (await confirm(t('removeConfirm', { title: todo.title }))) {
      removeTodo.mutate(todo.id);
    }
  }

  const visibleTodos = (todos ?? []).filter((todo) =>
    filter === 'all' || (filter === 'done' ? todo.done : !todo.done),
  );
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayEnd = dayStart + 24 * 60 * 60 * 1000;
  const openTodos = (todos ?? []).filter((todo) => !todo.done);
  const overdueCount = openTodos.filter((todo) => todo.dueAt && new Date(todo.dueAt).getTime() < dayStart).length;
  const dueTodayCount = openTodos.filter((todo) => todo.dueAt && new Date(todo.dueAt).getTime() >= dayStart && new Date(todo.dueAt).getTime() < dayEnd).length;
  const completedCount = (todos ?? []).filter((todo) => todo.done).length;

  return (
    <div className="max-w-2xl">
      <PageHeader title={t('title')} />

      {!isLoading && !isError && (todos?.length ?? 0) > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label={t('summaryLabel')}>
          <Card className="p-4">
            <p className="text-sm text-muted">{t('overdue')}</p>
            <p className="mt-1 font-display text-2xl text-ink">{overdueCount}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-muted">{t('dueToday')}</p>
            <p className="mt-1 font-display text-2xl text-ink">{dueTodayCount}</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-muted">{t('completed')}</p>
            <p className="mt-1 font-display text-2xl text-ink">{completedCount}</p>
          </Card>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) createTodo.mutate();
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
        <Input
          type="datetime-local"
          aria-label={t('dueDateLabel')}
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          className="w-full sm:w-56 sm:shrink-0"
        />
        <Button type="submit" variant="primary" disabled={createTodo.isPending}>
          {t('add')}
        </Button>
      </form>

      <p className="mt-2 min-h-5 text-sm text-muted" role="status" aria-live="polite">
        {createTodo.isSuccess || toggleDone.isSuccess || removeTodo.isSuccess ? t('actionSaved') : ''}
      </p>
      {(createTodo.isError || toggleDone.isError || removeTodo.isError) && (
        <p className="mt-2 text-sm text-error" role="alert">{t('actionFailed')}</p>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label={t('filterLabel')}>
        {([
          { key: 'all', label: t('filterAll') },
          { key: 'open', label: t('filterOpen') },
          { key: 'done', label: t('filterDone') },
        ] as const).map(({ key, label }) => (
          <Button
            key={key}
            type="button"
            variant={filter === key ? 'outline' : 'ghost'}
            aria-pressed={filter === key}
            className="min-h-10 px-3"
            onClick={() => setFilter(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {isError ? (
        <p className="mt-6 text-sm text-error" role="alert">{t('loadError')}</p>
      ) : isLoading ? (
        <p className="mt-6 text-sm text-muted">{t('loading')}</p>
      ) : (
        <Card className="mt-6 divide-y divide-rule">
          {visibleTodos.map((todo) => (
            <div key={todo.id} className="flex items-center gap-3 px-4 py-3.5">
              <input
                type="checkbox"
                aria-label={t('markDoneLabel', { title: todo.title })}
                checked={todo.done}
                onChange={(e) => toggleDone.mutate({ id: todo.id, done: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-accent)]"
              />
              <div className="flex-1">
                <p className={todo.done ? 'text-muted line-through' : 'text-print'}>
                  {todo.title}
                </p>
                {todo.dueAt && (
                  <p className="font-outlier text-xs text-muted">
                    {t('due')}{' '}
                    <LtrDate
                      value={new Date(todo.dueAt)}
                      options={{ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }}
                    />
                  </p>
                )}
              </div>
              <Button type="button" variant="destructive" className="min-h-10 px-3" aria-label={t('removeLabel', { title: todo.title })} onClick={() => confirmRemove(todo)}>
                {t('remove')}
              </Button>
            </div>
          ))}
          {visibleTodos.length === 0 && (
            <div className="px-4 py-8 text-center">
              <p className="text-sm text-muted">{todos?.length ? t('noMatches') : t('empty')}</p>
              {!todos?.length && (
                <button type="button" className="mt-2 text-sm text-print underline underline-offset-4 hover:text-accent-2" onClick={() => document.querySelector<HTMLInputElement>('input[aria-label]')?.focus()}>
                  {t('firstTask')}
                </button>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
