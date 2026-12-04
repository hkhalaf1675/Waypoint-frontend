'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { NoteTag } from '@/lib/api-types';
import { Badge, Button, Input } from '@/components/ui';

export interface TagPickerProps {
  noteId: string;
  assignedTags: NoteTag[];
}

/** Toggles tags on a single note, with inline creation of new tags. Callers
 * (the note editor page) own refetching the note itself -- this invalidates
 * `['note', noteId]` on every assign/unassign, so as long as that page uses the
 * same query key its tag list updates without any prop callback. */
export function TagPicker({ noteId, assignedTags }: TagPickerProps) {
  const t = useTranslations('noteTags');
  const tCommon = useTranslations('common');
  const queryClient = useQueryClient();
  const [newTagName, setNewTagName] = useState('');
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const { data: allTags } = useQuery<NoteTag[]>({
    queryKey: ['note-tags'],
    queryFn: () => apiFetch<NoteTag[]>('/note-tags'),
  });

  const assignedIds = new Set(assignedTags.map((tag) => tag.id));

  function invalidateAfterTagChange() {
    queryClient.invalidateQueries({ queryKey: ['note', noteId] });
  }

  const assignTag = useMutation({
    mutationFn: (tagId: string) => apiFetch(`/notes/${noteId}/tags`, { method: 'POST', body: { tagId } }),
    onSuccess: invalidateAfterTagChange,
  });

  const unassignTag = useMutation({
    mutationFn: (tagId: string) => apiFetch(`/notes/${noteId}/tags/${tagId}`, { method: 'DELETE' }),
    onSuccess: invalidateAfterTagChange,
  });

  const createTag = useMutation({
    mutationFn: () => apiFetch<NoteTag>('/note-tags', { method: 'POST', body: { name: newTagName } }),
    onSuccess: (tag) => {
      setNewTagName('');
      queryClient.invalidateQueries({ queryKey: ['note-tags'] });
      assignTag.mutate(tag.id);
    },
  });

  function toggleTag(tagId: string) {
    if (assignedIds.has(tagId)) {
      unassignTag.mutate(tagId);
    } else {
      assignTag.mutate(tagId);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    function closeOnOutside(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setIsOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  const visibleTags = (allTags ?? []).filter((tag) => tag.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {(assignTag.isError || unassignTag.isError || createTag.isError) && (
        <p className="w-full text-sm text-error" role="alert">{tCommon('actionFailed')}</p>
      )}
      {assignedTags.map((tag) => (
        <button key={tag.id} type="button" onClick={() => toggleTag(tag.id)} aria-label={t('removeTagLabel', { name: tag.name })} className="rounded-full focus-visible:outline-2 focus-visible:outline-focus">
          <Badge tone="solid">{tag.name} <span aria-hidden="true">×</span></Badge>
        </button>
      ))}
      <div ref={rootRef} className="relative">
        <button ref={triggerRef} type="button" className="inline-flex min-h-10 items-center justify-center rounded-[var(--radius-stock)] bg-cotton px-3 text-xs text-print shadow-[var(--edge-stock),var(--cast-stock)] hover:shadow-[var(--edge-stock),var(--cast-stock-lift)] focus-visible:outline-2 focus-visible:outline-focus" aria-expanded={isOpen} onClick={() => setIsOpen((value) => !value)}>
          + {t('addTags')}
        </button>
        {isOpen && <div className="absolute start-0 top-full z-[var(--z-dropdown)] mt-1 w-64 rounded-[var(--radius-stock)] border border-rule bg-cotton p-3 shadow-[var(--cast-stock)]" role="region" aria-label={t('addTags')}>
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('searchTags')} aria-label={t('searchTags')} className="min-h-10" autoFocus />
          <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {visibleTags.map((tag) => <button key={tag.id} type="button" aria-pressed={assignedIds.has(tag.id)} onClick={() => toggleTag(tag.id)} className="flex min-h-9 w-full items-center justify-between rounded-[var(--radius-input)] px-2 text-start text-sm hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-focus"><span className="truncate">{tag.name}</span><span className="text-xs text-muted">{assignedIds.has(tag.id) ? t('assigned') : t('add')}</span></button>)}
            {visibleTags.length === 0 && <p className="px-2 py-2 text-sm text-muted">{t('noTagsFound')}</p>}
          </div>
          <form onSubmit={(event) => { event.preventDefault(); if (newTagName.trim()) createTag.mutate(); }} className="mt-2 flex gap-1 border-t border-rule pt-2">
            <Input value={newTagName} onChange={(event) => setNewTagName(event.target.value)} placeholder={t('newTagPlaceholder')} aria-label={t('newTagPlaceholder')} className="min-h-10 min-w-0 flex-1 px-2 text-sm" />
            <Button type="submit" variant="outline" className="min-h-10 px-3 text-xs" disabled={createTag.isPending || !newTagName.trim()}>{t('create')}</Button>
          </form>
        </div>}
      </div>
    </div>
  );
}
