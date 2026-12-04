'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useRouter } from '@/i18n/navigation';
import { apiFetch } from '@/lib/api-client';
import type { Note, Notebook } from '@/lib/api-types';
import { Button, Select } from '@/components/ui';
import { useConfirm } from '@/components/confirm-dialog';
import { NoteEditor } from '@/components/notes/NoteEditor';
import { TagPicker } from '@/components/notes/TagPicker';
import { OverflowMenu } from '@/components/notes/OverflowMenu';

export default function NoteDetailPage() {
  const t = useTranslations('noteDetail');
  const tEditor = useTranslations('noteEditor');
  const locale = useLocale();
  const confirm = useConfirm();
  const { noteId } = useParams<{ noteId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const titleInputRef = useRef<HTMLTextAreaElement>(null);
  const titleInitialized = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRevision = useRef(0);
  const pendingPatch = useRef<{ title?: string; content?: unknown[]; notebookId?: string | null }>({});
  const [saveStatus, setSaveStatus] = useState<'idle' | 'unsaved' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const { data: note, isError: noteError, refetch: refetchNote } = useQuery<Note>({
    queryKey: ['note', noteId],
    queryFn: () => apiFetch<Note>(`/notes/${noteId}`),
  });

  const { data: notebooks } = useQuery<Notebook[]>({
    queryKey: ['notebooks'],
    queryFn: () => apiFetch<Notebook[]>('/notebooks'),
  });

  // Re-arms the one-time title sync below whenever the route's noteId changes, so a
  // client-side navigation straight from one note to another (e.g. a future
  // next/previous or related-note link) re-syncs the title field instead of keeping
  // the previous note's text while the rest of the page already shows the new note.
  useEffect(() => {
    titleInitialized.current = false;
  }, [noteId]);

  useEffect(() => {
    if (note && !titleInitialized.current) {
      setTitle(note.title);
      titleInitialized.current = true;
    }
  }, [note]);

  useEffect(() => {
    const input = titleInputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  }, [title]);

  const saveNote = useMutation({
    mutationFn: ({ body }: { body: { title?: string; content?: unknown[]; notebookId?: string | null }; revision: number }) =>
      apiFetch<Note>(`/notes/${noteId}`, { method: 'PATCH', body }),
    onSuccess: (updated, { revision }) => {
      queryClient.setQueryData(['note', noteId], updated);
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      if (revision === saveRevision.current && Object.keys(pendingPatch.current).length === 0) {
        setLastSavedAt(new Date());
        setSaveStatus('saved');
      }
    },
    onError: (_error, { revision }) => {
      if (revision === saveRevision.current) setSaveStatus('error');
    },
  });
  const mutateNote = saveNote.mutate;

  const deleteNote = useMutation({
    mutationFn: () => apiFetch(`/notes/${noteId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      router.push('/notes');
    },
  });

  const flushPendingSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const body = pendingPatch.current;
    pendingPatch.current = {};
    if (!Object.keys(body).length) return;
    const revision = saveRevision.current;
    setSaveStatus('saving');
    mutateNote({ body, revision });
  }, [mutateNote]);

  // Flush a pending edit when leaving the note, and offer an explicit save shortcut.
  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      flushPendingSave();
    };
  }, [noteId, flushPendingSave]);

  useEffect(() => {
    function handleSaveShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's' && (event.target as HTMLElement)?.closest('.note-detail')) {
        event.preventDefault();
        flushPendingSave();
      }
    }
    function flushWhenHidden() {
      if (document.visibilityState === 'hidden') flushPendingSave();
    }
    document.addEventListener('keydown', handleSaveShortcut);
    document.addEventListener('visibilitychange', flushWhenHidden);
    window.addEventListener('pagehide', flushPendingSave);
    return () => {
      document.removeEventListener('keydown', handleSaveShortcut);
      document.removeEventListener('visibilitychange', flushWhenHidden);
      window.removeEventListener('pagehide', flushPendingSave);
    };
  }, [flushPendingSave]);

  function scheduleSave(patch: { title?: string; content?: unknown[]; notebookId?: string | null }, immediate = false) {
    pendingPatch.current = { ...pendingPatch.current, ...patch };
    saveRevision.current += 1;
    setSaveStatus('unsaved');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (immediate) flushPendingSave();
    else saveTimer.current = setTimeout(flushPendingSave, 800);
  }

  function handleTitleChange(value: string) {
    setTitle(value);
    scheduleSave({ title: value });
  }

  function handleContentChange(content: unknown[]) {
    scheduleSave({ content });
  }

  async function handleDelete() {
    if (await confirm(t('deleteConfirm', { title: note?.title || t('titlePlaceholder') }))) {
      deleteNote.mutate();
    }
  }

  function retrySave() {
    if (Object.keys(pendingPatch.current).length) {
      flushPendingSave();
      return;
    }
    if (saveNote.variables) {
      setSaveStatus('saving');
      saveNote.mutate({ ...saveNote.variables, revision: saveRevision.current });
    }
  }

  if (!note) {
    return noteError ? <div className="flex flex-col items-start gap-2" role="alert"><p className="text-sm text-error">{t('loadError')}</p><Button type="button" variant="outline" onClick={() => void refetchNote()}>{t('retry')}</Button></div> : <p role="status" className="text-sm text-muted">{t('loading')}</p>;
  }

  return (
    <div className="note-detail mx-auto max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Link
          href="/notes"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-print"
        >
          <span aria-hidden="true">←</span>
          {t('back')}
        </Link>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-3">
          <p className="text-sm text-muted" role="status" aria-live="polite">
            {saveStatus === 'unsaved' && t('unsaved')}
            {saveStatus === 'saving' && t('saving')}
            {saveStatus === 'error' && (
              <span className="text-accent-2">
                {t('saveError')}{' '}
                <button type="button" onClick={retrySave} className="min-h-10 rounded px-2 underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus">
                  {t('retry')}
                </button>
              </span>
            )}
            {saveStatus === 'saved' && lastSavedAt
              ? t('savedAt', { time: lastSavedAt.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }) })
              : saveStatus === 'saved' ? t('saved') : null}
          </p>

          <OverflowMenu label={t('actions')} items={[{ label: t('delete'), onClick: handleDelete, destructive: true }]} />
        </div>
      </div>
      {deleteNote.isError && <p className="mt-3 text-sm text-error" role="alert">{t('deleteError')}</p>}

      <textarea
        ref={titleInputRef}
        value={title}
        onChange={(e) => handleTitleChange(e.target.value)}
        placeholder={t('titlePlaceholder')}
        aria-label={t('titlePlaceholder')}
        rows={1}
        className="note-title mt-5 block w-full min-h-0 resize-none overflow-hidden border-none bg-transparent px-0 font-display text-3xl leading-tight text-ink shadow-none focus-visible:outline-2 focus-visible:outline-focus"
      />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Select
          value={note.notebookId ?? ''}
          onChange={(e) => scheduleSave({ notebookId: e.target.value || null }, true)}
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

      <div className="note-writing-area mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink-2">{tEditor('writing')}</span>
          <span className="text-xs text-muted">{tEditor('keyboardHint')}</span>
        </div>
        <NoteEditor key={note.id} note={note} onChange={handleContentChange} />
      </div>
    </div>
  );
}
