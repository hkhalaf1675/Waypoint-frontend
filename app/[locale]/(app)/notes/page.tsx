'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Note, NoteTag } from '@/lib/api-types';
import { useRouter, Link } from '@/i18n/navigation';
import { Badge, Button, Card, PageHeader, Select } from '@/components/ui';
import { NotebookSidebar } from '@/components/notes/NotebookSidebar';
import { BoardView } from '@/components/notes/BoardView';
import { NoteSearch } from '@/components/notes/NoteSearch';

type ViewMode = 'list' | 'board';

export default function NotesPage() {
  const t = useTranslations('notes');
  const router = useRouter();
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  const { data: tags } = useQuery<NoteTag[]>({
    queryKey: ['note-tags'],
    queryFn: () => apiFetch<NoteTag[]>('/note-tags'),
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

  const createNote = useMutation({
    mutationFn: () => apiFetch<Note>('/notes', { method: 'POST', body: { notebookId: selectedNotebookId } }),
    onSuccess: (note) => router.push(`/notes/${note.id}`),
  });

  function selectNotebook(notebookId: string | null) {
    setSelectedNotebookId(notebookId);
    setViewMode('list');
  }

  return (
    <div className="flex gap-8">
      <NotebookSidebar selectedNotebookId={selectedNotebookId} onSelect={selectNotebook} />

      <div className="min-w-0 flex-1">
        <PageHeader
          title={t('title')}
          description={t('description')}
          action={
            <div className="flex items-center gap-2">
              <NoteSearch />
              <Button type="button" variant="accent" onClick={() => createNote.mutate()} disabled={createNote.isPending}>
                {t('newNote')}
              </Button>
            </div>
          }
        />

        <div className="mt-6 flex items-center gap-3">
          <Select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="w-auto" aria-label={t('tagFilterLabel')}>
            <option value="">{t('allTags')}</option>
            {tags?.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </Select>

          {selectedNotebookId && (
            <div className="flex gap-1">
              <Button type="button" variant={viewMode === 'list' ? 'outline' : 'ghost'} onClick={() => setViewMode('list')}>
                {t('listView')}
              </Button>
              <Button type="button" variant={viewMode === 'board' ? 'outline' : 'ghost'} onClick={() => setViewMode('board')}>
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
              {notes?.map((note) => (
                <Link
                  key={note.id}
                  href={`/notes/${note.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-paper-2"
                >
                  <span className="min-w-0 flex-1 truncate text-print">{note.title || t('untitled')}</span>
                  <div className="flex gap-1">
                    {note.tags?.map(({ tag }) => (
                      <Badge key={tag.id} tone="neutral">
                        {tag.name}
                      </Badge>
                    ))}
                  </div>
                </Link>
              ))}
              {notes?.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">{t('empty')}</p>}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
