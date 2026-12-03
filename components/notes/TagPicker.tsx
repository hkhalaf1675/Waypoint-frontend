'use client';

import { useState } from 'react';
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
  const queryClient = useQueryClient();
  const [newTagName, setNewTagName] = useState('');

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

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {allTags?.map((tag) => (
        <button key={tag.id} type="button" onClick={() => toggleTag(tag.id)}>
          <Badge tone={assignedIds.has(tag.id) ? 'solid' : 'neutral'}>{tag.name}</Badge>
        </button>
      ))}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (newTagName.trim()) createTag.mutate();
        }}
        className="flex items-center gap-1"
      >
        <Input
          value={newTagName}
          onChange={(e) => setNewTagName(e.target.value)}
          placeholder={t('newTagPlaceholder')}
          className="min-h-8 w-32 py-1 text-sm"
        />
        <Button type="submit" variant="ghost" disabled={createTag.isPending}>
          {t('create')}
        </Button>
      </form>
    </div>
  );
}
