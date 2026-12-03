'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@/i18n/navigation';
import { apiFetch } from '@/lib/api-client';
import type { Note, Notebook } from '@/lib/api-types';
import { Button, Input, Select } from '@/components/ui';
import { useConfirm } from '@/components/confirm-dialog';
import { NoteEditor } from '@/components/notes/NoteEditor';
import { TagPicker } from '@/components/notes/TagPicker';

export default function NoteDetailPage() {
  const t = useTranslations('noteDetail');
  const confirm = useConfirm();
  const { noteId } = useParams<{ noteId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const titleInitialized = useRef(false);
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: note } = useQuery<Note>({
    queryKey: ['note', noteId],
    queryFn: () => apiFetch<Note>(`/notes/${noteId}`),
  });

  const { data: notebooks } = useQuery<Notebook[]>({
    queryKey: ['notebooks'],
    queryFn: () => apiFetch<Notebook[]>('/notebooks'),
  });

  useEffect(() => {
    if (note && !titleInitialized.current) {
      setTitle(note.title);
      titleInitialized.current = true;
    }
  }, [note]);

  // Clears any pending autosave timer left running when the user navigates away
  // mid-debounce -- otherwise it fires a PATCH against an unmounted page.
  useEffect(() => {
    return () => {
      if (titleTimer.current) clearTimeout(titleTimer.current);
      if (contentTimer.current) clearTimeout(contentTimer.current);
    };
  }, []);

  const saveNote = useMutation({
    mutationFn: (body: { title?: string; content?: unknown[]; notebookId?: string | null }) =>
      apiFetch<Note>(`/notes/${noteId}`, { method: 'PATCH', body }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['note', noteId], updated);
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
  });

  const deleteNote = useMutation({
    mutationFn: () => apiFetch(`/notes/${noteId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      router.push('/notes');
    },
  });

  // Title and content autosave independently, each on its own debounce timer, so
  // typing in one doesn't reset the other's pending save.
  function handleTitleChange(value: string) {
    setTitle(value);
    if (titleTimer.current) clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => saveNote.mutate({ title: value }), 800);
  }

  function handleContentChange(content: unknown[]) {
    if (contentTimer.current) clearTimeout(contentTimer.current);
    contentTimer.current = setTimeout(() => saveNote.mutate({ content }), 800);
  }

  async function handleDelete() {
    if (await confirm(t('deleteConfirm'))) {
      deleteNote.mutate();
    }
  }

  function retrySave() {
    if (saveNote.variables) saveNote.mutate(saveNote.variables);
  }

  if (!note) {
    return <p className="text-sm text-muted">{t('loading')}</p>;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Input
        value={title}
        onChange={(e) => handleTitleChange(e.target.value)}
        placeholder={t('titlePlaceholder')}
        aria-label={t('titlePlaceholder')}
        className="min-h-0 border-none bg-transparent px-0 font-display text-3xl text-ink shadow-none focus-visible:outline-none"
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={note.notebookId ?? ''}
            onChange={(e) => saveNote.mutate({ notebookId: e.target.value || null })}
            className="w-auto"
            aria-label={t('notebookLabel')}
          >
            <option value="">{t('unfiled')}</option>
            {notebooks?.map((notebook) => (
              <option key={notebook.id} value={notebook.id}>
                {notebook.name}
              </option>
            ))}
          </Select>

          <TagPicker noteId={note.id} assignedTags={note.tags?.map((assignment) => assignment.tag) ?? []} />
        </div>

        <div className="flex items-center gap-4">
          <p className="text-sm text-muted" role="status" aria-live="polite">
            {saveNote.isPending && t('saving')}
            {saveNote.isError && (
              <span className="text-accent-2">
                {t('saveError')}{' '}
                <button type="button" onClick={retrySave} className="underline underline-offset-4 hover:text-ink">
                  {t('retry')}
                </button>
              </span>
            )}
            {saveNote.isSuccess && !saveNote.isPending && t('saved')}
          </p>

          <Button type="button" variant="destructive" onClick={handleDelete}>
            {t('delete')}
          </Button>
        </div>
      </div>

      <div className="mt-8">
        <NoteEditor note={note} onChange={handleContentChange} />
      </div>
    </div>
  );
}
