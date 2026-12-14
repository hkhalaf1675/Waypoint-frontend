'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Notebook } from '@/lib/api-types';
import { Button, Input, Select } from '@/components/ui';
import { useConfirm } from '@/components/confirm-dialog';
import { OverflowMenu } from '@/components/notes/OverflowMenu';

/** 16px line icons, `currentColor`-stroked so they inherit each row's text color
 * (muted vs. print) automatically -- selection is still conveyed primarily through
 * background + font weight, never color alone, per the icons' own stroke width. */
function AllNotesIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="2" y="2.5" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <rect x="9" y="2.5" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <rect x="2" y="9.5" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <rect x="9" y="9.5" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function NotebookIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="2.5" y="2" width="11" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5.5 2v12" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

export interface NotebookSidebarProps {
  selectedNotebookId: string | null;
  onSelect: (notebookId: string | null) => void;
  totalNoteCount?: number;
  noteCountsByNotebookId?: Map<string, number>;
}

export function NotebookSidebar({ selectedNotebookId, onSelect, totalNoteCount, noteCountsByNotebookId }: NotebookSidebarProps) {
  const t = useTranslations('notebooks');
  const tCommon = useTranslations('common');
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const { data: notebooks, isLoading, isError, refetch } = useQuery<Notebook[]>({
    queryKey: ['notebooks'],
    queryFn: () => apiFetch<Notebook[]>('/notebooks'),
  });

  const createNotebook = useMutation({
    mutationFn: () => apiFetch<Notebook>('/notebooks', { method: 'POST', body: { name } }),
    onSuccess: (notebook) => {
      setName('');
      setShowCreate(false);
      queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      onSelect(notebook.id);
    },
  });

  const renameNotebook = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      apiFetch<Notebook>(`/notebooks/${id}`, { method: 'PATCH', body: { name } }),
    onSuccess: () => {
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['notebooks'] });
    },
  });

  const removeNotebook = useMutation({
    mutationFn: (id: string) => apiFetch(`/notebooks/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      if (selectedNotebookId === id) onSelect(null);
    },
  });

  function startEditing(notebook: Notebook) {
    setEditingId(notebook.id);
    setEditName(notebook.name);
  }

  async function confirmDelete(notebook: Notebook) {
    if (await confirm(t('deleteConfirm', { name: notebook.name }))) {
      removeNotebook.mutate(notebook.id);
    }
  }

  return (
    <nav aria-label={t('navigation')} className="w-full min-w-0 shrink-0 md:w-56">
      <div className="mb-2 flex items-center justify-between md:hidden">
        <label htmlFor="mobile-notebook-select" className="text-xs font-medium uppercase tracking-wide text-muted">{t('navigation')}</label>
        <button type="button" onClick={() => setShowCreate((value) => !value)} aria-expanded={showCreate} className="min-h-10 rounded-[var(--radius-input)] px-3 text-sm text-print underline underline-offset-4 hover:text-accent-2 focus-visible:outline-2 focus-visible:outline-focus">+ {t('addNotebook')}</button>
      </div>
      <Select id="mobile-notebook-select" className="mb-2 md:hidden" value={selectedNotebookId ?? ''} onChange={(event) => onSelect(event.target.value || null)} aria-label={t('navigation')}>
        <option value="">{t('allNotes')} ({totalNoteCount ?? 0})</option>
        {notebooks?.map((notebook) => <option key={notebook.id} value={notebook.id}>{notebook.name} ({noteCountsByNotebookId?.get(notebook.id) ?? 0})</option>)}
      </Select>
      <div className={showCreate ? 'block' : 'hidden'}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) createNotebook.mutate();
          }}
          className="mb-3 flex gap-1.5"
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('placeholder')}
            aria-label={t('placeholder')}
            className="min-h-10 min-w-0 flex-1 py-1.5 text-sm"
            autoFocus
          />
          <Button type="submit" variant="outline" className="min-h-10 px-3 text-xs" disabled={createNotebook.isPending || !name.trim()}>
            {t('create')}
          </Button>
          <Button type="button" variant="ghost" className="min-h-10 px-2 text-xs" onClick={() => { setShowCreate(false); setName(''); }}>{t('cancel')}</Button>
        </form>
      </div>
      <button
        type="button"
        onClick={() => onSelect(null)}
        aria-pressed={selectedNotebookId === null}
        className={`hidden w-full items-center justify-between gap-2 rounded-[var(--radius-input)] px-3 py-2 text-left text-sm md:flex ${
          selectedNotebookId === null ? 'bg-paper-2 font-medium text-print' : 'text-muted hover:text-print'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <AllNotesIcon />
          {t('allNotes')}
        </span>
        {totalNoteCount !== undefined && <span className="shrink-0 text-xs text-muted">{totalNoteCount}</span>}
      </button>

      <div className="mb-1 mt-4 hidden items-center justify-between md:flex">
        <h2 className="px-3 text-xs font-medium uppercase tracking-wide text-muted">{t('notebooks')}</h2>
        <button type="button" onClick={() => setShowCreate((value) => !value)} aria-label={t('addNotebook')} aria-expanded={showCreate} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-[var(--radius-input)] text-muted hover:bg-paper-2 hover:text-print focus-visible:outline-2 focus-visible:outline-focus">+</button>
      </div>

      {(isError || createNotebook.isError || renameNotebook.isError || removeNotebook.isError) && (
        <p className="mt-2 text-sm text-error" role="alert">{tCommon('actionFailed')}</p>
      )}

      {isLoading ? (
        <div className="mt-3 space-y-2" role="status" aria-label={t('loading')}>
          {[0, 1, 2].map((item) => <div key={item} className="h-9 animate-pulse rounded-[var(--radius-input)] bg-paper-3" />)}
        </div>
      ) : isError ? (
        <button type="button" onClick={() => void refetch()} className="mt-3 text-sm text-print underline underline-offset-4">{t('retry')}</button>
      ) : (
        <ul className="mt-2 space-y-0.5">
          {notebooks?.map((notebook) => (
            <li key={notebook.id}>
              {editingId === notebook.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editName.trim()) renameNotebook.mutate({ id: notebook.id, name: editName });
                  }}
                  className="flex items-center gap-1 px-1 py-1"
                >
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="min-h-8 min-w-0 flex-1 py-1 text-sm"
                    autoFocus
                  />
                  <Button type="submit" variant="ghost" className="shrink-0" disabled={renameNotebook.isPending}>
                    {t('save')}
                  </Button>
                  <Button type="button" variant="ghost" className="shrink-0" onClick={() => setEditingId(null)}>
                    {t('cancel')}
                  </Button>
                </form>
              ) : (
                <div
                  className={`group flex items-center gap-1 rounded-[var(--radius-input)] px-3 py-2 text-sm ${
                    selectedNotebookId === notebook.id ? 'bg-paper-2 font-medium text-print' : 'text-muted hover:text-print'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(notebook.id)}
                    aria-pressed={selectedNotebookId === notebook.id}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <NotebookIcon />
                      {notebook.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted">{noteCountsByNotebookId?.get(notebook.id) ?? 0}</span>
                  </button>
                  <OverflowMenu
                    label={t('notebookActions')}
                    className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                    items={[
                      { label: t('rename'), onClick: () => startEditing(notebook) },
                      { label: t('delete'), onClick: () => confirmDelete(notebook), destructive: true },
                    ]}
                  />
                </div>
              )}
            </li>
          ))}
          {notebooks?.length === 0 && <li className="px-3 py-2 text-sm text-muted">{t('empty')}</li>}
        </ul>
      )}
    </nav>
  );
}
