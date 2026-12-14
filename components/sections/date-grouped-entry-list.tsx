'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, type FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { apiFetch, ApiError } from '@/lib/api-client';
import type { SectionEntry, SectionField } from '@/lib/api-types';
import { useSectionSchema } from '@/lib/sections/use-section-schema';
import { FieldInput } from '@/lib/sections/field-input';
import { Button, FieldError, Label } from '@/components/ui';
import { LtrDate } from '@/components/ltr-date';
import { useConfirm } from '@/components/confirm-dialog';

/** The expanded, per-day list of individual entries for one date-grouped bucket:
 * display + inline edit + delete for each entry, plus an always-visible add form
 * prefilled with that bucket's exact date. Generalizes finance-entry-list.tsx's
 * pattern (same FieldInput/useSectionSchema reuse, same no-toggle add form) for any
 * section whose entries are grouped by a `date` field the user opted into, not
 * Finance's fixed date/amount/flow shape -- so every field renders generically here,
 * never assuming which key is the date one beyond `fieldType === 'date'`. */
export function DateGroupedEntryList({
  sectionId,
  fields,
  entries,
  defaultDateIso,
  dateFieldKey,
}: {
  sectionId: string;
  fields: SectionField[];
  entries: SectionEntry[];
  defaultDateIso: string;
  dateFieldKey: string;
}) {
  const t = useTranslations('sectionDetail');
  const tCommon = useTranslations('common');
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const entrySchema = useSectionSchema(fields);
  const addForm = useForm({ resolver: zodResolver(entrySchema), defaultValues: { [dateFieldKey]: defaultDateIso } });
  const editForm = useForm({ resolver: zodResolver(entrySchema) });

  function invalidateEntries() {
    queryClient.invalidateQueries({ queryKey: ['sections', sectionId, 'entries'] });
  }

  const addEntry = useMutation({
    mutationFn: (data: FieldValues) => apiFetch(`/sections/${sectionId}/entries`, { method: 'POST', body: data }),
    onSuccess: () => {
      addForm.reset({ [dateFieldKey]: defaultDateIso });
      setFormError(null);
      invalidateEntries();
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.message : tCommon('somethingWrong')),
  });

  const editEntry = useMutation({
    mutationFn: ({ entryId, data }: { entryId: string; data: FieldValues }) =>
      apiFetch(`/sections/${sectionId}/entries/${entryId}`, { method: 'PATCH', body: data }),
    onSuccess: () => {
      setEditingEntryId(null);
      invalidateEntries();
    },
  });

  const removeEntry = useMutation({
    mutationFn: (entryId: string) => apiFetch(`/sections/${sectionId}/entries/${entryId}`, { method: 'DELETE' }),
    onSuccess: invalidateEntries,
  });

  function startEdit(entry: SectionEntry) {
    setEditingEntryId(entry.id);
    editForm.reset(entry.data);
  }

  async function confirmDeleteEntry(entryId: string) {
    if (await confirm(t('deleteEntryConfirm'))) {
      removeEntry.mutate(entryId);
    }
  }

  function renderValue(field: SectionField, entry: SectionEntry) {
    const raw = entry.data[field.key];
    if (raw === undefined || raw === null || raw === '') return '';
    if (field.fieldType === 'date') {
      return <LtrDate value={new Date(raw as string)} options={{ year: 'numeric', month: '2-digit', day: '2-digit' }} />;
    }
    if (field.fieldType === 'number' || field.fieldType === 'currency') {
      return (
        <span dir="ltr" className="font-outlier">
          {String(raw)}
        </span>
      );
    }
    if (field.fieldType === 'boolean') {
      return raw ? t('booleanYes') : t('booleanNo');
    }
    return String(raw);
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) =>
        editingEntryId === entry.id ? (
          <form
            key={entry.id}
            onSubmit={editForm.handleSubmit((values) => editEntry.mutate({ entryId: entry.id, data: values }))}
            className="flex flex-wrap items-end gap-3 rounded-[var(--radius-input)] bg-paper-3 p-3"
          >
            {fields.map((field) => (
              <div key={field.id}>
                <Label>{field.label}</Label>
                <div className="mt-1">
                  <FieldInput field={field} register={editForm.register} />
                </div>
              </div>
            ))}
            <Button type="submit" variant="accent" className="min-h-0 px-3 py-1.5 text-xs" disabled={editEntry.isPending}>
              {t('save')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setEditingEntryId(null)}>
              {t('cancel')}
            </Button>
          </form>
        ) : (
          <div
            key={entry.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-input)] bg-paper-3 px-3 py-2.5"
          >
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {fields.map((field) => (
                <span key={field.id}>
                  <span className="text-xs text-muted">{field.label}: </span>
                  <span className="text-ink">{renderValue(field, entry)}</span>
                </span>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => startEdit(entry)} className="text-sm text-muted hover:text-ink">
                {t('edit')}
              </button>
              <button onClick={() => confirmDeleteEntry(entry.id)} className="text-sm text-error underline-offset-4 hover:underline">
                {t('delete')}
              </button>
            </div>
          </div>
        ),
      )}

      <form
        onSubmit={addForm.handleSubmit((values) => addEntry.mutate(values))}
        className="flex flex-wrap items-end gap-3 rounded-[var(--radius-input)] border border-dashed border-rule-2 bg-paper p-3"
      >
        {fields.map((field) => (
          <div key={field.id}>
            <Label>{field.label}</Label>
            <div className="mt-1">
              <FieldInput field={field} register={addForm.register} />
            </div>
          </div>
        ))}
        <Button type="submit" variant="accent" className="min-h-0 px-3 py-1.5 text-xs" disabled={addEntry.isPending}>
          {t('addEntry')}
        </Button>
      </form>
      <FieldError>{formError}</FieldError>
    </div>
  );
}
