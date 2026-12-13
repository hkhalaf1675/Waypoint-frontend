'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Section, Todo } from '@/lib/api-types';
import { Badge, Button, Card, Input, PageHeader, Select } from '@/components/ui';
import { LtrDate } from '@/components/ltr-date';
import { useConfirm } from '@/components/confirm-dialog';

export default function TodosPage() {
  const t = useTranslations('todos');
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [topicId, setTopicId] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const [newTopicName, setNewTopicName] = useState('');
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editTopicName, setEditTopicName] = useState('');

  const { data: todos, isLoading, isError } = useQuery<Todo[]>({
    queryKey: ['todos'],
    queryFn: () => apiFetch<Todo[]>('/todos'),
  });

  // Topics are Section rows (kind: 'todo') -- same ['sections'] query/cache the
  // Sections page itself uses, just filtered down here.
  const { data: allSections } = useQuery<Section[]>({
    queryKey: ['sections'],
    queryFn: () => apiFetch<Section[]>('/sections'),
  });
  const topics = (allSections ?? []).filter((section) => section.kind === 'todo');

  const createTodo = useMutation({
    mutationFn: () =>
      apiFetch<Todo>('/todos', {
        method: 'POST',
        body: {
          title,
          dueAt: dueAt ? new Date(dueAt).toISOString() : undefined,
          sectionId: topicId || undefined,
        },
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

  const reassignTopic = useMutation({
    mutationFn: ({ id, sectionId }: { id: string; sectionId: string | null }) =>
      apiFetch<Todo>(`/todos/${id}`, { method: 'PATCH', body: { sectionId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos'] }),
  });

  const removeTodo = useMutation({
    mutationFn: (id: string) => apiFetch(`/todos/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['todos'] }),
  });

  const createTopic = useMutation({
    mutationFn: () => apiFetch<Section>('/sections', { method: 'POST', body: { name: newTopicName.trim(), kind: 'todo' } }),
    onSuccess: () => {
      setNewTopicName('');
      queryClient.invalidateQueries({ queryKey: ['sections'] });
    },
  });

  const renameTopic = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      apiFetch<Section>(`/sections/${id}`, { method: 'PATCH', body: { name } }),
    onSuccess: () => {
      setEditingTopicId(null);
      queryClient.invalidateQueries({ queryKey: ['sections'] });
    },
  });

  const removeTopic = useMutation({
    mutationFn: (id: string) => apiFetch(`/sections/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sections'] });
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  async function confirmRemove(todo: Todo) {
    if (await confirm(t('removeConfirm', { title: todo.title }))) {
      removeTodo.mutate(todo.id);
    }
  }

  function startEditingTopic(topic: Section) {
    setEditingTopicId(topic.id);
    setEditTopicName(topic.name);
  }

  async function confirmDeleteTopic(topic: Section) {
    if (await confirm(t('deleteTopicConfirm', { name: topic.name }))) {
      removeTopic.mutate(topic.id);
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

  // A user with no topics sees exactly one group (no header, today's flat list);
  // once topics exist, "No topic" always leads so plain tasks stay the default view.
  const showGroupHeaders = topics.length > 0;
  const groups: { key: string; label: string; todos: Todo[] }[] = showGroupHeaders
    ? [
        { key: 'none', label: t('noTopic'), todos: visibleTodos.filter((todo) => !todo.sectionId) },
        ...topics.map((topic) => ({ key: topic.id, label: topic.name, todos: visibleTodos.filter((todo) => todo.sectionId === topic.id) })),
      ]
    : [{ key: 'all', label: '', todos: visibleTodos }];

  function renderTodoRow(todo: Todo) {
    const isOverdue = !todo.done && !!todo.dueAt && new Date(todo.dueAt).getTime() < dayStart;
    return (
      <div key={todo.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap">
        <input
          type="checkbox"
          aria-label={t('markDoneLabel', { title: todo.title })}
          checked={todo.done}
          onChange={(e) => toggleDone.mutate({ id: todo.id, done: e.target.checked })}
          className="h-4 w-4 shrink-0 accent-[var(--color-accent)]"
        />
        <div className="min-w-0 flex-1">
          <p className={todo.done ? 'text-muted line-through' : 'text-print'}>
            {todo.title}
          </p>
          {todo.dueAt && (
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 font-outlier text-xs text-muted">
              {t('due')}{' '}
              <LtrDate
                value={new Date(todo.dueAt)}
                options={{ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }}
              />
              {isOverdue && <Badge tone="warning">{t('overdue')}</Badge>}
            </p>
          )}
        </div>
        {topics.length > 0 && (
          <Select
            value={todo.sectionId ?? ''}
            aria-label={t('topicFieldLabel', { title: todo.title })}
            onChange={(e) => reassignTopic.mutate({ id: todo.id, sectionId: e.target.value || null })}
            className="min-h-10 w-full py-1.5 text-xs sm:w-40"
          >
            <option value="">{t('noTopic')}</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </Select>
        )}
        <Button type="button" variant="destructive" className="min-h-10 px-3" aria-label={t('removeLabel', { title: todo.title })} onClick={() => confirmRemove(todo)}>
          {t('remove')}
        </Button>
      </div>
    );
  }

  const hasTodos = !isLoading && !isError && (todos?.length ?? 0) > 0;

  return (
    <div className="max-w-5xl">
      <PageHeader title={t('title')} />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[272px_minmax(0,1fr)] lg:items-start lg:gap-8">
        {/* Sidebar: at-a-glance counts + topic management, out of the main column's
            way so the task list itself reads as one clean strip rather than a long
            vertical stack of unrelated controls. */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-10">
          {hasTodos && (
            <Card className="p-4" aria-label={t('summaryLabel')}>
              <p className="font-outlier text-xs font-medium uppercase tracking-wide text-muted">{t('summaryLabel')}</p>
              <dl className="mt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-sm text-muted">{t('overdue')}</dt>
                  <dd><Badge tone={overdueCount > 0 ? 'warning' : 'neutral'}>{overdueCount}</Badge></dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-sm text-muted">{t('dueToday')}</dt>
                  <dd><Badge tone="neutral">{dueTodayCount}</Badge></dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-sm text-muted">{t('completed')}</dt>
                  <dd><Badge tone="success">{completedCount}</Badge></dd>
                </div>
              </dl>
            </Card>
          )}

          <Card className="p-4">
            <p className="font-outlier text-xs font-medium uppercase tracking-wide text-muted">{t('topicsLabel')}</p>
            <div className="mt-3 flex flex-col gap-1">
              {topics.map((topic) =>
                editingTopicId === topic.id ? (
                  <form
                    key={topic.id}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (editTopicName.trim()) renameTopic.mutate({ id: topic.id, name: editTopicName });
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <Input
                      value={editTopicName}
                      onChange={(e) => setEditTopicName(e.target.value)}
                      className="min-h-0 min-w-0 flex-1 py-1.5 text-xs"
                      autoFocus
                    />
                    <Button type="submit" variant="accent" className="min-h-0 h-8 px-2 text-xs" disabled={renameTopic.isPending}>
                      {t('save')}
                    </Button>
                    <Button type="button" variant="ghost" className="min-h-0 h-8 px-1 text-xs" onClick={() => setEditingTopicId(null)}>
                      {t('cancel')}
                    </Button>
                  </form>
                ) : (
                  <div key={topic.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-input)] px-2.5 py-2 hover:bg-paper-2">
                    <span className="min-w-0 truncate text-sm text-print">{topic.name}</span>
                    <span className="flex shrink-0 items-center gap-2.5 text-xs">
                      <button type="button" className="text-muted underline-offset-4 hover:text-ink hover:underline" onClick={() => startEditingTopic(topic)}>
                        {t('renameTopic')}
                      </button>
                      <button type="button" className="text-ink-2 underline-offset-4 hover:text-ink hover:underline" onClick={() => confirmDeleteTopic(topic)}>
                        {t('deleteTopic')}
                      </button>
                    </span>
                  </div>
                ),
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newTopicName.trim()) createTopic.mutate();
              }}
              className={`flex items-center gap-1.5 ${topics.length > 0 ? 'mt-2 border-t border-rule pt-3' : 'mt-3'}`}
            >
              <Input
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                placeholder={t('topicNamePlaceholder')}
                aria-label={t('topicNamePlaceholder')}
                className="min-h-0 min-w-0 flex-1 py-1.5 text-xs"
              />
              <Button type="submit" variant="outline" className="min-h-0 h-8 shrink-0 px-3 text-xs" disabled={createTopic.isPending}>
                {t('addTopic')}
              </Button>
            </form>
          </Card>
        </aside>

        <div className="min-w-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim()) createTodo.mutate();
            }}
            className="flex flex-col gap-2 sm:flex-row sm:flex-wrap"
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
            {topics.length > 0 && (
              <Select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                aria-label={t('topicsLabel')}
                className="w-full sm:w-40 sm:shrink-0"
              >
                <option value="">{t('noTopic')}</option>
                {topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))}
              </Select>
            )}
            <Button type="submit" variant="primary" disabled={createTodo.isPending}>
              {t('add')}
            </Button>
          </form>

          <p className="mt-2 min-h-5 text-sm text-muted" role="status" aria-live="polite">
            {createTodo.isSuccess || toggleDone.isSuccess || removeTodo.isSuccess || reassignTopic.isSuccess || createTopic.isSuccess || renameTopic.isSuccess || removeTopic.isSuccess ? t('actionSaved') : ''}
          </p>
          {(createTodo.isError || toggleDone.isError || removeTodo.isError || reassignTopic.isError || createTopic.isError || renameTopic.isError || removeTopic.isError) && (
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
          ) : visibleTodos.length === 0 ? (
            <Card className="mt-6">
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-muted">{todos?.length ? t('noMatches') : t('empty')}</p>
                {!todos?.length && (
                  <button type="button" className="mt-2 text-sm text-print underline underline-offset-4 hover:text-accent-2" onClick={() => document.querySelector<HTMLInputElement>('input[aria-label]')?.focus()}>
                    {t('firstTask')}
                  </button>
                )}
              </div>
            </Card>
          ) : (
            <Card className="mt-6 divide-y divide-rule">
              {groups.map((group) => (
                <div key={group.key}>
                  {showGroupHeaders && (
                    <div className="flex items-center justify-between gap-3 bg-paper-2 px-4 py-2.5">
                      <span className="text-sm font-medium text-ink">{group.label}</span>
                      <Badge tone="neutral">{group.todos.length}</Badge>
                    </div>
                  )}
                  {group.todos.length > 0 && (
                    <div className="divide-y divide-rule">{group.todos.map(renderTodoRow)}</div>
                  )}
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
