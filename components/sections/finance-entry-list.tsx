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

/** The expanded, per-bucket list of individual finance transactions: display +
 * inline edit + delete for each entry, plus an always-visible add form (same
 * no-toggle pattern the generic entries form already uses) prefilled with the
 * bucket's date. Reuses the hoisted FieldInput and useSectionSchema exactly as the
 * generic entry form does -- no parallel form system. */
export function FinanceEntryList({
  sectionId,
  fields,
  entries,
  defaultDateIso,
}: {
  sectionId: string;
  fields: SectionField[];
  entries: SectionEntry[];
  defaultDateIso: string;
}) {
  const t = useTranslations('financeSection');
  const tDetail = useTranslations('sectionDetail');
  const tCommon = useTranslations('common');
  const queryClient = useQueryClient();
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const entrySchema = useSectionSchema(fields);
  const addForm = useForm({ resolver: zodResolver(entrySchema), defaultValues: { date: defaultDateIso } });
  const editForm = useForm({ resolver: zodResolver(entrySchema) });

  function invalidateEntries() {
    queryClient.invalidateQueries({ queryKey: ['sections', sectionId, 'entries'] });
  }

  const addEntry = useMutation({
    mutationFn: (data: FieldValues) => apiFetch(`/sections/${sectionId}/entries`, { method: 'POST', body: data }),
    onSuccess: () => {
      addForm.reset({ date: defaultDateIso });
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

  function confirmDeleteEntry(entryId: string) {
    if (window.confirm(t('deleteEntryConfirm'))) {
      removeEntry.mutate(entryId);
    }
  }

  function renderValue(field: SectionField, entry: SectionEntry) {
    const raw = entry.data[field.key];
    if (field.key === 'date' && raw) {
      return <LtrDate value={new Date(raw as string)} options={{ year: 'numeric', month: '2-digit', day: '2-digit' }} />;
    }
    if ((field.fieldType === 'currency' || field.fieldType === 'number') && raw !== undefined) {
      return <span dir="ltr">{String(raw)}</span>;
    }
    return <span>{String(raw ?? '')}</span>;
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) =>
        editingEntryId === entry.id ? (
          <form
            key={entry.id}
            onSubmit={editForm.handleSubmit((values) => editEntry.mutate({ entryId: entry.id, data: values }))}
            className="flex flex-wrap items-end gap-3 rounded-sm border border-line bg-paper-raised p-3"
          >
            {fields.map((field) => (
              <div key={field.id}>
                <Label className="normal-case tracking-normal">{field.label}</Label>
                <div className="mt-1">
                  <FieldInput field={field} register={editForm.register} />
                </div>
              </div>
            ))}
            <Button type="submit" variant="accent" className="px-3 py-1.5 text-xs" disabled={editEntry.isPending}>
              {tDetail('save')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="px-3 py-1.5 text-xs"
              onClick={() => setEditingEntryId(null)}
            >
              {tDetail('cancel')}
            </Button>
          </form>
        ) : (
          <div
            key={entry.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-paper-raised px-3 py-2.5"
          >
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {fields.map((field) => (
                <span key={field.id}>
                  <span className="font-mono text-[11px] uppercase tracking-wide text-ink-faint">
                    {field.label}:{' '}
                  </span>
                  <span className="text-ink">{renderValue(field, entry)}</span>
                </span>
              ))}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => startEdit(entry)}
                className="font-mono text-xs uppercase tracking-wide text-ink-faint hover:text-ink"
              >
                {tDetail('edit')}
              </button>
              <button
                onClick={() => confirmDeleteEntry(entry.id)}
                className="font-mono text-xs uppercase tracking-wide text-ink-faint hover:text-rust-dark"
              >
                {tDetail('delete')}
              </button>
            </div>
          </div>
        ),
      )}

      <form
        onSubmit={addForm.handleSubmit((values) => addEntry.mutate(values))}
        className="flex flex-wrap items-end gap-3 rounded-sm border border-dashed border-line-strong bg-paper p-3"
      >
        {fields.map((field) => (
          <div key={field.id}>
            <Label className="normal-case tracking-normal">{field.label}</Label>
            <div className="mt-1">
              <FieldInput field={field} register={addForm.register} />
            </div>
          </div>
        ))}
        <Button type="submit" variant="accent" className="px-3 py-1.5 text-xs" disabled={addEntry.isPending}>
          {t('addEntry')}
        </Button>
      </form>
      <FieldError>{formError}</FieldError>
    </div>
  );
}
