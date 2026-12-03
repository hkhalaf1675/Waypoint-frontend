'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Notebook } from '@/lib/api-types';
import { Button, Input } from '@/components/ui';
import { useConfirm } from '@/components/confirm-dialog';

export interface NotebookSidebarProps {
  selectedNotebookId: string | null;
  onSelect: (notebookId: string | null) => void;
  totalNoteCount?: number;
  noteCountsByNotebookId?: Map<string, number>;
}

export function NotebookSidebar({ selectedNotebookId, onSelect, totalNoteCount, noteCountsByNotebookId }: NotebookSidebarProps) {
  const t = useTranslations('notebooks');
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const { data: notebooks, isLoading } = useQuery<Notebook[]>({
    queryKey: ['notebooks'],
    queryFn: () => apiFetch<Notebook[]>('/notebooks'),
  });

  const createNotebook = useMutation({
    mutationFn: () => apiFetch<Notebook>('/notebooks', { method: 'POST', body: { name } }),
    onSuccess: (notebook) => {
      setName('');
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
    <nav className="w-56 shrink-0">
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`flex w-full items-center justify-between gap-2 rounded-[var(--radius-input)] px-3 py-2 text-left text-sm ${
          selectedNotebookId === null ? 'bg-paper-2 font-medium text-print' : 'text-muted hover:text-print'
        }`}
      >
        <span className="min-w-0 truncate">{t('allNotes')}</span>
        {totalNoteCount !== undefined && <span className="shrink-0 text-xs text-muted">{totalNoteCount}</span>}
      </button>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) createNotebook.mutate();
        }}
        className="mt-3 flex gap-1.5"
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('placeholder')}
          className="min-h-9 min-w-0 flex-1 py-1.5 text-sm"
        />
        <Button type="submit" variant="outline" className="min-h-9 px-3 text-xs" disabled={createNotebook.isPending}>
          {t('create')}
        </Button>
      </form>

      {isLoading ? (
        <p className="mt-3 text-sm text-muted">{t('loading')}</p>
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
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                  >
                    <span className="min-w-0 truncate">{notebook.name}</span>
                    <span className="shrink-0 text-xs text-muted">{noteCountsByNotebookId?.get(notebook.id) ?? 0}</span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="shrink-0 opacity-0 group-hover:opacity-100"
                    onClick={() => startEditing(notebook)}
                  >
                    {t('rename')}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="shrink-0 opacity-0 group-hover:opacity-100"
                    onClick={() => confirmDelete(notebook)}
                  >
                    {t('delete')}
                  </Button>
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
