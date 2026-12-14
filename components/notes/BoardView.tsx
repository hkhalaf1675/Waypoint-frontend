'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  defaultKeyboardCoordinateGetter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { apiFetch } from '@/lib/api-client';
import type { BoardColumn, Note, Notebook } from '@/lib/api-types';
import { Badge, Button, Input } from '@/components/ui';
import { Link, useRouter } from '@/i18n/navigation';
import { useConfirm } from '@/components/confirm-dialog';
import { OverflowMenu } from '@/components/notes/OverflowMenu';

// Not a real board column id -- the implicit bucket for notes filed in this
// notebook that haven't been dropped into a column yet (`boardColumnId: null`).
const UNASSIGNED_COLUMN = '__unassigned__';

export interface BoardViewProps {
  notebookId: string;
  tagFilter?: string;
  sortBy?: 'updatedAt' | 'createdAt' | 'title';
}

/** Drag only reassigns a note's column (`boardColumnId`), never its order within
 * one: the list endpoint sorts by `updatedAt desc`, not `position` (see
 * notes.service.ts#listNotes), so a within-column reorder would just revert on
 * the next refetch -- not built here rather than shipping something that silently
 * undoes itself. */
export function BoardView({ notebookId, tagFilter = '', sortBy = 'updatedAt' }: BoardViewProps) {
  const t = useTranslations('board');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const confirm = useConfirm();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [newColumnName, setNewColumnName] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [unassignedBlocked, setUnassignedBlocked] = useState(false);

  const { data: notebook, isLoading: notebookLoading, isError: notebookError, refetch: refetchNotebook } = useQuery<Notebook>({
    queryKey: ['notebook', notebookId],
    queryFn: () => apiFetch<Notebook>(`/notebooks/${notebookId}`),
  });

  const { data: notes, isLoading: notesLoading, isError: notesError, refetch: refetchNotes } = useQuery<Note[]>({
    queryKey: ['notes', notebookId],
    queryFn: () => apiFetch<Note[]>(`/notes?notebookId=${notebookId}`),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: defaultKeyboardCoordinateGetter }),
  );

  const updateColumns = useMutation({
    mutationFn: (boardColumns: BoardColumn[] | null) =>
      apiFetch<Notebook>(`/notebooks/${notebookId}`, { method: 'PATCH', body: { boardColumns } }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['notebook', notebookId], updated);
      queryClient.invalidateQueries({ queryKey: ['notes', notebookId] });
    },
  });

  // Separate from updateColumns: the unassigned bucket isn't an entry in boardColumns
  // (it's just notes with boardColumnId: null), so its label/visibility are plain
  // Notebook fields instead.
  const updateUnassigned = useMutation({
    mutationFn: (body: { unassignedColumnName?: string; unassignedColumnHidden?: boolean }) =>
      apiFetch<Notebook>(`/notebooks/${notebookId}`, { method: 'PATCH', body }),
    onSuccess: (updated) => queryClient.setQueryData(['notebook', notebookId], updated),
  });

  const moveNote = useMutation({
    mutationFn: ({ noteId, boardColumnId }: { noteId: string; boardColumnId: string | null }) =>
      apiFetch<Note>(`/notes/${noteId}`, { method: 'PATCH', body: { boardColumnId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notes', notebookId] }),
  });

  const createNote = useMutation({
    mutationFn: (boardColumnId: string | null) =>
      apiFetch<Note>('/notes', { method: 'POST', body: { notebookId, boardColumnId } }),
    onSuccess: (note) => router.push(`/notes/${note.id}`),
  });

  if (notebookLoading) {
    return <div role="status" className="space-y-2">{[0, 1].map((item) => <div key={item} className="h-12 animate-pulse rounded-[var(--radius-stock)] bg-paper-2" />)}</div>;
  }

  if (notebookError || !notebook) {
    return <div className="flex flex-col items-start gap-2" role="alert"><p className="text-sm text-error">{tCommon('actionFailed')}</p><Button type="button" variant="outline" onClick={() => void refetchNotebook()}>{t('retry')}</Button></div>;
  }

  if (notesError) {
    return <div className="flex flex-col items-start gap-2" role="alert"><p className="text-sm text-error">{tCommon('actionFailed')}</p><Button type="button" variant="outline" onClick={() => void refetchNotes()}>{t('retry')}</Button></div>;
  }

  if (!notebook.boardColumns) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted">{t('disabled')}</p>
        {(updateColumns.isError || moveNote.isError || createNote.isError) && (
          <p className="text-sm text-error" role="alert">{tCommon('actionFailed')}</p>
        )}
        <Button type="button" variant="outline" onClick={() => updateColumns.mutate([])} disabled={updateColumns.isPending}>
          {t('enable')}
        </Button>
      </div>
    );
  }

  const columns = notebook.boardColumns;

  function addColumn() {
    if (!newColumnName.trim()) return;
    updateColumns.mutate([...columns, { id: crypto.randomUUID(), name: newColumnName.trim() }]);
    setNewColumnName('');
  }

  function renameColumn(columnId: string, name: string) {
    updateColumns.mutate(columns.map((column) => (column.id === columnId ? { ...column, name } : column)));
  }

  async function removeColumn(column: BoardColumn) {
    if (await confirm(t('deleteColumnConfirm', { name: column.name }))) {
      updateColumns.mutate(columns.filter((c) => c.id !== column.id));
    }
  }

  function renameUnassigned(name: string) {
    setUnassignedBlocked(false);
    updateUnassigned.mutate({ unassignedColumnName: name });
  }

  async function removeUnassigned(name: string, noteCount: number) {
    if (noteCount > 0) {
      setUnassignedBlocked(true);
      return;
    }
    setUnassignedBlocked(false);
    if (await confirm(t('deleteUnassignedConfirm', { name }))) {
      updateUnassigned.mutate({ unassignedColumnHidden: true });
    }
  }

  const boardNotes = [...(notes ?? [])]
    .filter((note) => !tagFilter || note.tags?.some(({ tag }) => tag.id === tagFilter))
    .sort((a, b) => sortBy === 'title' ? a.title.localeCompare(b.title, locale) : sortBy === 'createdAt' ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  function notesIn(columnId: string | null) {
    return boardNotes.filter((note) => note.boardColumnId === columnId);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveNoteId(null);
    const { active, over } = event;
    if (!over) return;
    const noteId = active.id as string;
    const targetColumnId = over.id === UNASSIGNED_COLUMN ? null : (over.id as string);
    const note = boardNotes.find((n) => n.id === noteId);
    if (note && note.boardColumnId !== targetColumnId) {
      moveNote.mutate({ noteId, boardColumnId: targetColumnId });
    }
  }

  const activeNote = activeNoteId ? boardNotes.find((n) => n.id === activeNoteId) : undefined;
  const unassignedNotes = notesIn(null);
  const unassignedName = notebook.unassignedColumnName || t('unassigned');
  // The persisted hide flag only sticks while the bucket is actually empty -- notes
  // always need somewhere to land, so it reappears the moment one ends up here again
  // (e.g. another column gets deleted and prunes its notes' boardColumnId to null).
  const unassignedHidden = notebook.unassignedColumnHidden && unassignedNotes.length === 0;

  return (
    <div>
      {(updateColumns.isError || moveNote.isError || createNote.isError || updateUnassigned.isError) && (
        <p className="mb-3 text-sm text-error" role="alert">{tCommon('actionFailed')}</p>
      )}
      {unassignedBlocked && <p className="mb-3 text-sm text-error" role="alert">{t('deleteUnassignedBlocked')}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          addColumn();
        }}
        className="mb-4 flex gap-1.5"
      >
        <Input
          value={newColumnName}
          onChange={(e) => setNewColumnName(e.target.value)}
          placeholder={t('newColumnPlaceholder')}
          aria-label={t('newColumnPlaceholder')}
          className="min-h-9 w-48 py-1.5 text-sm"
        />
        <Button type="submit" variant="outline" className="min-h-9 px-3 text-xs" disabled={updateColumns.isPending}>
          {t('addColumn')}
        </Button>
      </form>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={(event: DragStartEvent) => setActiveNoteId(event.active.id as string)}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4 focus-visible:outline-2 focus-visible:outline-focus" role="region" aria-label={t('boardRegion')} tabIndex={0}>
          {!unassignedHidden && (
            <BoardColumnView
              id={UNASSIGNED_COLUMN}
              name={unassignedName}
              notes={unassignedNotes}
              columns={columns}
              currentColumnId={null}
              loading={notesLoading}
              onMoveNote={(noteId, boardColumnId) => moveNote.mutate({ noteId, boardColumnId })}
              onRename={renameUnassigned}
              onDelete={() => removeUnassigned(unassignedName, unassignedNotes.length)}
              onCreateNote={() => createNote.mutate(null)}
            />
          )}
          {columns.map((column) => (
            <BoardColumnView
              key={column.id}
              id={column.id}
              name={column.name}
              notes={notesIn(column.id)}
              columns={columns}
              currentColumnId={column.id}
              loading={notesLoading}
              onMoveNote={(noteId, boardColumnId) => moveNote.mutate({ noteId, boardColumnId })}
              onRename={(name) => renameColumn(column.id, name)}
              onDelete={() => removeColumn(column)}
              onCreateNote={() => createNote.mutate(column.id)}
            />
          ))}
        </div>

        <DragOverlay>{activeNote ? <NoteCardContent note={activeNote} /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}

function BoardColumnView({
  id,
  name,
  notes,
  columns,
  currentColumnId,
  loading,
  onMoveNote,
  onRename,
  onDelete,
  onCreateNote,
}: {
  id: string;
  name: string;
  notes: Note[];
  columns: BoardColumn[];
  currentColumnId: string | null;
  loading: boolean;
  onMoveNote: (noteId: string, columnId: string | null) => void;
  onRename?: (name: string) => void;
  onDelete?: () => void;
  onCreateNote: () => void;
}) {
  const t = useTranslations('board');
  const { setNodeRef, isOver } = useDroppable({ id });
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(name);

  return (
    <div
      ref={setNodeRef}
      className={`flex w-64 shrink-0 flex-col gap-2 rounded-[var(--radius-stock)] p-3 transition-colors duration-[var(--dur-short)] ${
        isOver ? 'bg-paper-3 ring-2 ring-board' : 'bg-paper-2 shadow-[var(--edge-stock)]'
      }`}
    >
      <div className="flex items-center gap-1">
        {isEditing && onRename ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editName.trim()) onRename(editName.trim());
              setIsEditing(false);
            }}
            className="flex min-w-0 flex-1 items-center gap-1"
          >
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="min-h-7 min-w-0 flex-1 py-0.5 text-xs"
              autoFocus
            />
            <Button type="submit" variant="ghost" className="shrink-0">
              {t('save')}
            </Button>
          </form>
        ) : (
          <>
            <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-print">
              {name} <span className="text-muted">({notes.length})</span>
            </h3>
            {(onRename || onDelete) && (
              <OverflowMenu
                label={t('columnActions')}
                items={[
                  ...(onRename
                    ? [
                        {
                          label: t('rename'),
                          onClick: () => {
                            setEditName(name);
                            setIsEditing(true);
                          },
                        },
                      ]
                    : []),
                  ...(onDelete ? [{ label: t('delete'), onClick: onDelete, destructive: true }] : []),
                ]}
              />
            )}
          </>
        )}
      </div>

      <div className="flex min-h-16 flex-1 flex-col gap-2">
        {notes.map((note) => (
          <NoteCard key={note.id} note={note} columns={columns} currentColumnId={currentColumnId} onMove={onMoveNote} />
        ))}
        {loading && <div className="h-20 animate-pulse rounded-[var(--radius-input)] bg-paper-3" role="status" aria-label={t('loading')} />}
        {notes.length === 0 && !loading && (
          <div className="flex flex-col items-start gap-1 rounded-[var(--radius-input)] px-2 py-3 text-start">
            <p className="text-xs text-muted">{t('emptyColumn')}</p>
            <button type="button" onClick={onCreateNote} className="text-xs text-muted underline underline-offset-4 hover:text-print">
              {t('addNote')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function NoteCard({ note, columns, currentColumnId, onMove }: { note: Note; columns: BoardColumn[]; currentColumnId: string | null; onMove: (noteId: string, columnId: string | null) => void }) {
  const t = useTranslations('board');
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: note.id });
  const destinations = columns.filter((column) => column.id !== currentColumnId);
  const menuItems = [
    ...(currentColumnId !== null ? [{ label: t('moveTo', { column: t('unassigned') }), onClick: () => onMove(note.id, null) }] : []),
    ...destinations.map((column) => ({ label: t('moveTo', { column: column.name }), onClick: () => onMove(note.id, column.id) })),
  ];
  return (
    <div
      ref={setNodeRef}
      className={`relative rounded-[var(--radius-stock)] bg-cotton bg-[image:var(--tex-cotton)] p-3 pe-12 text-print shadow-[var(--edge-stock),var(--cast-stock)] transition-[opacity,box-shadow,transform] duration-[var(--dur-short)] hover:-translate-y-px hover:shadow-[var(--edge-stock),var(--cast-stock-lift)] focus-within:ring-2 focus-within:ring-focus ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <NoteCardContent note={note} />
      <div className="absolute end-1 top-1 flex items-center gap-0.5">
        {menuItems.length > 0 && <OverflowMenu label={t('noteActions', { title: note.title || t('untitled') })} items={menuItems} />}
        <button type="button" {...attributes} {...listeners} aria-label={t('dragNote', { title: note.title || t('untitled') })} title={t('dragNoteTitle')} className="inline-flex min-h-10 min-w-10 touch-none cursor-grab items-center justify-center rounded-[var(--radius-input)] text-muted hover:bg-paper-2 hover:text-print focus-visible:outline-2 focus-visible:outline-focus active:cursor-grabbing">
          <span aria-hidden="true">⠿</span>
        </button>
      </div>
    </div>
  );
}

function NoteCardContent({ note }: { note: Note }) {
  const t = useTranslations('board');
  const locale = useLocale();
  return (
    <div>
      <Link href={`/notes/${note.id}`} className="rounded-sm text-sm text-print hover:underline focus-visible:outline-2 focus-visible:outline-focus">
        {note.title || t('untitled')}
      </Link>
      {note.plainText && <p className="mt-1 line-clamp-2 text-xs text-muted">{note.plainText}</p>}
      {note.tags && note.tags.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {note.tags.slice(0, 3).map(({ tag }) => (
            <Badge key={tag.id} tone="neutral">
              {tag.name}
            </Badge>
          ))}
          {note.tags.length > 3 && <Badge tone="neutral">+{note.tags.length - 3}</Badge>}
        </div>
      )}
      <p className="mt-2 text-[11px] text-muted">{t('updated', { time: new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(note.updatedAt)) })}</p>
    </div>
  );
}
