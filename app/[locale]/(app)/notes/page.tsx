'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Note, Notebook, NoteTag } from '@/lib/api-types';
import { useRouter, Link } from '@/i18n/navigation';
import { Badge, Button, Card, Input, PageHeader, Select } from '@/components/ui';
import { useConfirm } from '@/components/confirm-dialog';
import { NotebookSidebar } from '@/components/notes/NotebookSidebar';
import { BoardView } from '@/components/notes/BoardView';
import { NoteSearch } from '@/components/notes/NoteSearch';

type ViewMode = 'list' | 'board';
type SortBy = 'updatedAt' | 'createdAt' | 'title';

/** Localized "3 days ago" style phrasing -- Intl.RelativeTimeFormat already
 * handles pluralization and locale per next-intl's active locale, so no
 * translation strings are needed for the units themselves. */
function formatRelativeTime(iso: string, locale: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const diffMinutes = Math.round(diffMs / 60_000);
  if (Math.abs(diffMinutes) < 60) return rtf.format(diffMinutes, 'minute');
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return rtf.format(diffHours, 'hour');
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) return rtf.format(diffDays, 'day');
  const diffMonths = Math.round(diffDays / 30);
  if (Math.abs(diffMonths) < 12) return rtf.format(diffMonths, 'month');
  return rtf.format(Math.round(diffMonths / 12), 'year');
}

export default function NotesPage() {
  const t = useTranslations('notes');
  const locale = useLocale();
  const router = useRouter();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('updatedAt');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const { data: tags } = useQuery<NoteTag[]>({
    queryKey: ['note-tags'],
    queryFn: () => apiFetch<NoteTag[]>('/note-tags'),
  });

  const { data: notebooks } = useQuery<Notebook[]>({
    queryKey: ['notebooks'],
    queryFn: () => apiFetch<Notebook[]>('/notebooks'),
  });

  const { data: notes, isLoading } = useQuery<Note[]>({
    queryKey: ['notes', selectedNotebookId, tagFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (selectedNotebookId) params.set('notebookId', selectedNotebookId);
      if (tagFilter) params.set('tagId', tagFilter);
      return apiFetch<Note[]>(`/notes?${params.toString()}`);
    },
    enabled: viewMode === 'list',
  });

  // Fetched once, unfiltered, purely to derive sidebar counts -- there's no
  // count-aggregate endpoint, and this list is small enough per user that a
  // second light GET is cheaper than adding one.
  const { data: allNotes } = useQuery<Note[]>({
    queryKey: ['notes', 'all'],
    queryFn: () => apiFetch<Note[]>('/notes'),
  });

  const noteCountsByNotebookId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const note of allNotes ?? []) {
      if (!note.notebookId) continue;
      counts.set(note.notebookId, (counts.get(note.notebookId) ?? 0) + 1);
    }
    return counts;
  }, [allNotes]);

  const notebookById = useMemo(() => new Map((notebooks ?? []).map((notebook) => [notebook.id, notebook])), [notebooks]);
  const activeTag = tags?.find((tag) => tag.id === tagFilter);

  // Sorting is a pure client-side re-order of the already-filtered page of notes
  // (the list endpoint always returns `updatedAt desc` -- see notes.service.ts#listNotes)
  // rather than a new query param, since every field it sorts by is already present
  // on each row and the result set here is small per user.
  const sortedNotes = useMemo(() => {
    if (!notes) return notes;
    const sorted = [...notes];
    if (sortBy === 'title') {
      sorted.sort((a, b) => (a.title || '').localeCompare(b.title || '', locale));
    } else if (sortBy === 'createdAt') {
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return sorted;
  }, [notes, sortBy, locale]);

  const createNote = useMutation({
    mutationFn: () => apiFetch<Note>('/notes', { method: 'POST', body: { notebookId: selectedNotebookId } }),
    onSuccess: (note) => router.push(`/notes/${note.id}`),
  });

  function invalidateNoteLists() {
    queryClient.invalidateQueries({ queryKey: ['notes'] });
  }

  const renameNote = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => apiFetch<Note>(`/notes/${id}`, { method: 'PATCH', body: { title } }),
    onSuccess: () => {
      setRenamingId(null);
      invalidateNoteLists();
    },
  });

  const deleteNote = useMutation({
    mutationFn: (id: string) => apiFetch(`/notes/${id}`, { method: 'DELETE' }),
    onSuccess: invalidateNoteLists,
  });

  function selectNotebook(notebookId: string | null) {
    setSelectedNotebookId(notebookId);
    setViewMode('list');
  }

  function startRenaming(note: Note) {
    setRenamingId(note.id);
    setRenameValue(note.title);
  }

  function submitRename(id: string) {
    const title = renameValue.trim();
    if (title) renameNote.mutate({ id, title });
    else setRenamingId(null);
  }

  async function confirmDeleteNote(note: Note) {
    if (await confirm(t('deleteConfirm', { title: note.title || t('untitled') }))) {
      deleteNote.mutate(note.id);
    }
  }

  const hasActiveFilters = Boolean(selectedNotebookId || tagFilter);

  return (
    <div className="flex gap-8">
      <NotebookSidebar
        selectedNotebookId={selectedNotebookId}
        onSelect={selectNotebook}
        totalNoteCount={allNotes?.length}
        noteCountsByNotebookId={noteCountsByNotebookId}
      />

      <div className="min-w-0 flex-1">
        <PageHeader
          title={t('title')}
          description={t('description')}
          action={
            <Button type="button" variant="accent" onClick={() => createNote.mutate()} disabled={createNote.isPending}>
              {t('newNote')}
            </Button>
          }
        />

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <NoteSearch />

          <Select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="w-auto" aria-label={t('tagFilterLabel')}>
            <option value="">{t('allTags')}</option>
            {tags?.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </Select>

          {activeTag && (
            <button
              type="button"
              onClick={() => setTagFilter('')}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] bg-paper-2 px-2.5 py-0.5 text-sm text-muted hover:text-print"
            >
              {activeTag.name}
              <span aria-hidden="true">×</span>
            </button>
          )}

          <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)} className="w-auto" aria-label={t('sortLabel')}>
            <option value="updatedAt">{t('sortUpdated')}</option>
            <option value="createdAt">{t('sortCreated')}</option>
            <option value="title">{t('sortTitle')}</option>
          </Select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSelectedNotebookId(null);
                setTagFilter('');
              }}
              className="text-sm text-muted underline underline-offset-4 hover:text-print"
            >
              {t('clearFilters')}
            </button>
          )}

          {selectedNotebookId && (
            <div role="group" aria-label={t('viewSwitcherLabel')} className="ms-auto flex gap-1 rounded-[var(--radius-input)] border border-rule p-0.5">
              <Button
                type="button"
                variant={viewMode === 'list' ? 'outline' : 'ghost'}
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                {t('listView')}
              </Button>
              <Button
                type="button"
                variant={viewMode === 'board' ? 'outline' : 'ghost'}
                aria-pressed={viewMode === 'board'}
                onClick={() => setViewMode('board')}
              >
                {t('boardView')}
              </Button>
            </div>
          )}
        </div>

        <div className="mt-6">
          {viewMode === 'board' && selectedNotebookId ? (
            <BoardView notebookId={selectedNotebookId} />
          ) : isLoading ? (
            <p className="text-sm text-muted">{t('loading')}</p>
          ) : (
            <Card className="divide-y divide-rule">
              {sortedNotes?.map((note) => {
                const notebookName = note.notebookId ? notebookById.get(note.notebookId)?.name : t('unfiled');
                const isRenaming = renamingId === note.id;

                return (
                  <div key={note.id} className="group flex items-center gap-3 px-4 py-3.5 hover:bg-paper-2">
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          submitRename(note.id);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-1.5"
                      >
                        <Input
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          aria-label={t('renameLabel')}
                          className="min-h-9 min-w-0 flex-1 py-1.5 text-sm"
                          autoFocus
                        />
                        <Button type="submit" variant="ghost" disabled={renameNote.isPending}>
                          {t('save')}
                        </Button>
                        <Button type="button" variant="ghost" onClick={() => setRenamingId(null)}>
                          {t('cancel')}
                        </Button>
                      </form>
                    ) : (
                      <Link href={`/notes/${note.id}`} className="min-w-0 flex-1">
                        <span className="block truncate text-print">{note.title || t('untitled')}</span>
                        {note.plainText && <span className="mt-0.5 block truncate text-sm text-muted">{note.plainText}</span>}
                      </Link>
                    )}

                    {!isRenaming && (
                      <div className="flex shrink-0 items-center gap-3">
                        {!selectedNotebookId && (
                          <span className="hidden text-xs text-muted sm:inline">{notebookName}</span>
                        )}
                        <div className="hidden gap-1 md:flex">
                          {note.tags?.map(({ tag }) => (
                            <Badge key={tag.id} tone="neutral">
                              {tag.name}
                            </Badge>
                          ))}
                        </div>
                        <span className="hidden text-xs text-muted lg:inline">{t('updated', { time: formatRelativeTime(note.updatedAt, locale) })}</span>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100">
                          <Button type="button" variant="ghost" onClick={() => startRenaming(note)}>
                            {t('rename')}
                          </Button>
                          <Button type="button" variant="destructive" onClick={() => confirmDeleteNote(note)}>
                            {t('delete')}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {sortedNotes?.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-muted">
                  <p>{hasActiveFilters ? t('emptyFiltered') : t('empty')}</p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNotebookId(null);
                        setTagFilter('');
                      }}
                      className="mt-2 underline underline-offset-4 hover:text-print"
                    >
                      {t('clearFilters')}
                    </button>
                  )}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
