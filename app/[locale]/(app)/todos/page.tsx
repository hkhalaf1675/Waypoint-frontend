'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Todo } from '@/lib/api-types';
import { Button, Card, Input, PageHeader } from '@/components/ui';
import { LtrDate } from '@/components/ltr-date';

export default function TodosPage() {
  const t = useTranslations('todos');
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState('');

  const { data: todos, isLoading } = useQuery<Todo[]>({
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

  return (
    <div className="max-w-2xl">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) createTodo.mutate();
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
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          className="w-56 shrink-0"
        />
        <Button type="submit" variant="accent" disabled={createTodo.isPending}>
          {t('add')}
        </Button>
      </form>

      {isLoading ? (
        <p className="mt-6 font-mono text-sm text-ink-faint">{t('loading')}</p>
      ) : (
        <Card className="mt-6 divide-y divide-line">
          {todos?.map((todo) => (
            <div key={todo.id} className="flex items-center gap-3 px-4 py-3.5">
              <input
                type="checkbox"
                checked={todo.done}
                onChange={(e) => toggleDone.mutate({ id: todo.id, done: e.target.checked })}
                className="h-4 w-4 accent-rust"
              />
              <div className="flex-1">
                <p className={todo.done ? 'text-ink-faint line-through' : 'text-ink'}>
                  {todo.title}
                </p>
                {todo.dueAt && (
                  <p className="font-mono text-xs text-ink-soft">
                    {t('due')}{' '}
                    <LtrDate
                      value={new Date(todo.dueAt)}
                      options={{ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }}
                    />
                  </p>
                )}
              </div>
              <button
                onClick={() => removeTodo.mutate(todo.id)}
                className="font-mono text-xs uppercase tracking-wide text-ink-faint hover:text-rust-dark"
              >
                {t('remove')}
              </button>
            </div>
          ))}
          {todos?.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-ink-soft">{t('empty')}</p>
          )}
        </Card>
      )}
    </div>
  );
}
