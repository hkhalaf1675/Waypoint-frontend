'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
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

// Not a real board column id -- the implicit bucket for notes filed in this
// notebook that haven't been dropped into a column yet (`boardColumnId: null`).
const UNASSIGNED_COLUMN = '__unassigned__';

export interface BoardViewProps {
  notebookId: string;
}

/** Drag only reassigns a note's column (`boardColumnId`), never its order within
 * one: the list endpoint sorts by `updatedAt desc`, not `position` (see
 * notes.service.ts#listNotes), so a within-column reorder would just revert on
 * the next refetch -- not built here rather than shipping something that silently
 * undoes itself. */
export function BoardView({ notebookId }: BoardViewProps) {
  const t = useTranslations('board');
  const confirm = useConfirm();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [newColumnName, setNewColumnName] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);

  const { data: notebook } = useQuery<Notebook>({
    queryKey: ['notebook', notebookId],
    queryFn: () => apiFetch<Notebook>(`/notebooks/${notebookId}`),
  });

  const { data: notes } = useQuery<Note[]>({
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

  if (!notebook) {
    return null;
  }

  if (!notebook.boardColumns) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted">{t('disabled')}</p>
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

  function notesIn(columnId: string | null) {
    return (notes ?? []).filter((note) => note.boardColumnId === columnId);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveNoteId(null);
    const { active, over } = event;
    if (!over) return;
    const noteId = active.id as string;
    const targetColumnId = over.id === UNASSIGNED_COLUMN ? null : (over.id as string);
    const note = notes?.find((n) => n.id === noteId);
    if (note && note.boardColumnId !== targetColumnId) {
      moveNote.mutate({ noteId, boardColumnId: targetColumnId });
    }
  }

  const activeNote = activeNoteId ? notes?.find((n) => n.id === activeNoteId) : undefined;

  return (
    <div>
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
        <div className="flex gap-4 overflow-x-auto pb-4">
          <BoardColumnView
            id={UNASSIGNED_COLUMN}
            name={t('unassigned')}
            notes={notesIn(null)}
            onCreateNote={() => createNote.mutate(null)}
          />
          {columns.map((column) => (
            <BoardColumnView
              key={column.id}
              id={column.id}
              name={column.name}
              notes={notesIn(column.id)}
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
  onRename,
  onDelete,
  onCreateNote,
}: {
  id: string;
  name: string;
  notes: Note[];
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
              <ColumnMenu
                onRename={
                  onRename &&
                  (() => {
                    setEditName(name);
                    setIsEditing(true);
                  })
                }
                onDelete={onDelete}
              />
            )}
          </>
        )}
      </div>

      <div className="flex min-h-16 flex-1 flex-col gap-2">
        {notes.map((note) => (
          <NoteCard key={note.id} note={note} />
        ))}
        {notes.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-input)] border border-dashed border-rule-2 px-2 py-4 text-center">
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

/** A small overflow menu local to the board column header -- not promoted to
 * `components/ui.tsx` since this is the only place a menu like this is needed
 * yet (see react-patterns: don't abstract before a second use). */
function ColumnMenu({ onRename, onDelete }: { onRename?: () => void; onDelete?: () => void }) {
  const t = useTranslations('board');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  function choose(action?: () => void) {
    setOpen(false);
    action?.();
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={t('columnActions')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="rounded-[var(--radius-input)] px-1.5 py-0.5 text-muted hover:bg-paper-3 hover:text-print"
      >
        &#8942;
      </button>
      {open && (
        <div
          role="menu"
          className="absolute end-0 top-full z-[var(--z-dropdown)] mt-1 min-w-28 rounded-[var(--radius-input)] bg-cotton py-1 shadow-[var(--edge-stock),var(--cast-stock)]"
        >
          {onRename && (
            <button
              type="button"
              role="menuitem"
              onClick={() => choose(onRename)}
              className="block w-full px-3 py-1.5 text-start text-sm text-muted hover:bg-paper-2 hover:text-print"
            >
              {t('rename')}
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              role="menuitem"
              onClick={() => choose(onDelete)}
              className="block w-full px-3 py-1.5 text-start text-sm text-ink-2 hover:bg-paper-2 hover:text-accent-2"
            >
              {t('delete')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function NoteCard({ note }: { note: Note }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: note.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`touch-none cursor-grab rounded-[var(--radius-stock)] bg-cotton bg-[image:var(--tex-cotton)] p-3 text-print shadow-[var(--edge-stock),var(--cast-stock)] transition-[opacity,box-shadow,transform] duration-[var(--dur-short)] hover:-translate-y-px hover:shadow-[var(--edge-stock),var(--cast-stock-lift)] ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <NoteCardContent note={note} />
    </div>
  );
}

function NoteCardContent({ note }: { note: Note }) {
  const t = useTranslations('board');
  return (
    <div>
      <Link href={`/notes/${note.id}`} className="text-sm text-print hover:underline">
        {note.title || t('untitled')}
      </Link>
      {note.plainText && <p className="mt-1 line-clamp-2 text-xs text-muted">{note.plainText}</p>}
      {note.tags && note.tags.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {note.tags.map(({ tag }) => (
            <Badge key={tag.id} tone="neutral">
              {tag.name}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
