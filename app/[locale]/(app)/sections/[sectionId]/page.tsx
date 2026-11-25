'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, type FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from '@/i18n/navigation';
import { apiFetch, ApiError } from '@/lib/api-client';
import type { Section, SectionEntry, SectionField, FieldType } from '@/lib/api-types';
import { useSectionSchema } from '@/lib/sections/use-section-schema';
import { Button, Card, FieldError, Input, Label, PageHeader, Select } from '@/components/ui';

const FIELD_TYPES: FieldType[] = ['text', 'number', 'currency', 'date', 'select', 'boolean', 'url'];

const addFieldSchema = z.object({
  key: z.string().min(1).regex(/^[a-z][a-z0-9_]*$/, 'lowercase snake_case'),
  label: z.string().min(1),
  fieldType: z.enum(FIELD_TYPES),
  required: z.boolean(),
  options: z.string().optional(), // comma-separated, only used for "select"
});
type AddFieldForm = z.infer<typeof addFieldSchema>;

// key and fieldType are immutable after creation (changing the key would orphan
// existing entries' data, which is keyed by it) -- the edit form only ever touches
// label/config, never those two.
const editFieldSchema = z.object({
  label: z.string().min(1),
  required: z.boolean(),
  options: z.string().optional(),
});
type EditFieldForm = z.infer<typeof editFieldSchema>;

function optionsToString(field: SectionField): string {
  const options = field.config.options as string[] | undefined;
  return options?.join(', ') ?? '';
}

/** One input per field, chosen by fieldType -- the dynamic-form-from-field-config
 * piece the architecture doc calls out as the hardest part of this page. */
function FieldInput({ field, register }: { field: SectionField; register: ReturnType<typeof useForm<FieldValues>>['register'] }) {
  switch (field.fieldType) {
    case 'boolean':
      return <input type="checkbox" {...register(field.key)} className="h-4 w-4 accent-rust" />;
    case 'number':
    case 'currency':
      return <Input type="number" step="any" {...register(field.key)} className="py-1.5 text-sm" />;
    case 'date':
      return <Input type="date" {...register(field.key)} className="py-1.5 text-sm" />;
    case 'select': {
      const options = (field.config.options as string[] | undefined) ?? [];
      return (
        <Select {...register(field.key)} className="py-1.5 text-sm">
          <option value="">—</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </Select>
      );
    }
    default:
      return <Input type="text" {...register(field.key)} className="py-1.5 text-sm" />;
  }
}

export default function SectionDetailPage() {
  const t = useTranslations('sectionDetail');
  const tFieldTypes = useTranslations('fieldTypes');
  const tCommon = useTranslations('common');
  const { sectionId } = useParams<{ sectionId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [entryError, setEntryError] = useState<string | null>(null);
  const [showAddField, setShowAddField] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingSection, setEditingSection] = useState(false);
  const [sectionName, setSectionName] = useState('');

  const { data: section } = useQuery<Section>({
    queryKey: ['sections', sectionId],
    queryFn: () => apiFetch<Section>(`/sections/${sectionId}`),
  });

  const { data: entries } = useQuery<SectionEntry[]>({
    queryKey: ['sections', sectionId, 'entries'],
    queryFn: () => apiFetch<SectionEntry[]>(`/sections/${sectionId}/entries`),
    enabled: !!section,
  });

  const fields = section?.fields ?? [];
  const entrySchema = useSectionSchema(fields);
  const entryForm = useForm({ resolver: zodResolver(entrySchema) });

  const fieldForm = useForm<AddFieldForm>({
    resolver: zodResolver(addFieldSchema),
    defaultValues: { key: '', label: '', fieldType: 'text', required: false, options: '' },
  });

  const editFieldForm = useForm<EditFieldForm>({ resolver: zodResolver(editFieldSchema) });

  function invalidateSection() {
    queryClient.invalidateQueries({ queryKey: ['sections', sectionId] });
  }

  const renameSection = useMutation({
    mutationFn: (name: string) => apiFetch<Section>(`/sections/${sectionId}`, { method: 'PATCH', body: { name } }),
    onSuccess: () => {
      setEditingSection(false);
      invalidateSection();
      queryClient.invalidateQueries({ queryKey: ['sections'] });
    },
  });

  const deleteSection = useMutation({
    mutationFn: () => apiFetch(`/sections/${sectionId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sections'] });
      router.push('/sections');
    },
  });

  const addField = useMutation({
    mutationFn: (values: AddFieldForm) =>
      apiFetch(`/sections/${sectionId}/fields`, {
        method: 'POST',
        body: {
          key: values.key,
          label: values.label,
          fieldType: values.fieldType,
          position: fields.length,
          config: {
            required: values.required,
            ...(values.fieldType === 'select'
              ? { options: values.options?.split(',').map((s) => s.trim()).filter(Boolean) }
              : {}),
          },
        },
      }),
    onSuccess: () => {
      fieldForm.reset();
      setShowAddField(false);
      invalidateSection();
    },
  });

  const editField = useMutation({
    mutationFn: ({ fieldId, values }: { fieldId: string; values: EditFieldForm & { fieldType: FieldType } }) =>
      apiFetch(`/sections/${sectionId}/fields/${fieldId}`, {
        method: 'PATCH',
        body: {
          label: values.label,
          config: {
            required: values.required,
            ...(values.fieldType === 'select'
              ? { options: values.options?.split(',').map((s) => s.trim()).filter(Boolean) }
              : {}),
          },
        },
      }),
    onSuccess: () => {
      setEditingFieldId(null);
      invalidateSection();
    },
  });

  const removeField = useMutation({
    mutationFn: (fieldId: string) => apiFetch(`/sections/${sectionId}/fields/${fieldId}`, { method: 'DELETE' }),
    onSuccess: invalidateSection,
  });

  // Reassigns position = array index for every field in the new order -- this also
  // doubles as the fix for ties (fields created before reordering existed all share
  // position 0), since the first reorder normalizes everyone to distinct positions.
  const reorderFields = useMutation({
    mutationFn: async (newOrder: SectionField[]) => {
      await Promise.all(
        newOrder.map((field, index) =>
          field.position === index
            ? null
            : apiFetch(`/sections/${sectionId}/fields/${field.id}`, {
                method: 'PATCH',
                body: { position: index },
              }),
        ),
      );
    },
    onSuccess: invalidateSection,
  });

  function moveField(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= fields.length || reorderFields.isPending) return;
    const reordered = [...fields];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    reorderFields.mutate(reordered);
  }

  function startEditField(field: SectionField) {
    setEditingFieldId(field.id);
    editFieldForm.reset({
      label: field.label,
      required: Boolean(field.config.required),
      options: optionsToString(field),
    });
  }

  function confirmDeleteField(field: SectionField) {
    if (window.confirm(t('deleteFieldConfirm', { label: field.label }))) {
      removeField.mutate(field.id);
    }
  }

  const addEntry = useMutation({
    mutationFn: (data: FieldValues) => apiFetch(`/sections/${sectionId}/entries`, { method: 'POST', body: data }),
    onSuccess: () => {
      entryForm.reset();
      setEntryError(null);
      queryClient.invalidateQueries({ queryKey: ['sections', sectionId, 'entries'] });
    },
    onError: (err) => setEntryError(err instanceof ApiError ? err.message : tCommon('somethingWrong')),
  });

  if (!section) return <p className="font-mono text-sm text-ink-faint">{t('loading')}</p>;

  return (
    <div className="max-w-4xl">
      {editingSection ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (sectionName.trim()) renameSection.mutate(sectionName);
          }}
          className="flex items-end gap-2 border-b border-line pb-6"
        >
          <div className="flex-1">
            <Label htmlFor="section-name">{t('sectionNameLabel')}</Label>
            <Input
              id="section-name"
              value={sectionName}
              onChange={(e) => setSectionName(e.target.value)}
              className="mt-1.5"
              autoFocus
            />
          </div>
          <Button type="submit" variant="accent" disabled={renameSection.isPending}>
            {t('save')}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setEditingSection(false)}>
            {t('cancel')}
          </Button>
        </form>
      ) : (
        <PageHeader
          eyebrow={t('eyebrow')}
          title={section.name}
          action={
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="px-3 py-1.5 text-xs"
                onClick={() => {
                  setEditingSection(true);
                  setSectionName(section.name);
                }}
              >
                {t('rename')}
              </Button>
              <Button
                variant="outline"
                className="border-rust-soft px-3 py-1.5 text-xs text-rust-dark hover:border-rust-dark"
                onClick={() => {
                  if (window.confirm(t('deleteSectionConfirm', { name: section.name }))) {
                    deleteSection.mutate();
                  }
                }}
              >
                {t('delete')}
              </Button>
            </div>
          }
        />
      )}

      <div className="mt-8 flex items-center justify-between">
        <h2 className="font-mono text-xs uppercase tracking-[0.1em] text-ink-soft">{t('fields')}</h2>
        <button
          onClick={() => setShowAddField((v) => !v)}
          className="font-mono text-xs uppercase tracking-wide text-rust hover:text-rust-dark"
        >
          {showAddField ? t('cancel') : t('addField')}
        </button>
      </div>

      {showAddField && (
        <form
          onSubmit={fieldForm.handleSubmit((values) => addField.mutate(values))}
          className="mt-3 flex flex-wrap items-end gap-2 rounded-md border border-line bg-paper-raised p-4"
        >
          <Input {...fieldForm.register('key')} placeholder={t('keyPlaceholder')} className="w-auto py-1.5 text-sm" />
          <Input {...fieldForm.register('label')} placeholder={t('labelPlaceholder')} className="w-auto py-1.5 text-sm" />
          <Select {...fieldForm.register('fieldType')} className="w-auto py-1.5 text-sm">
            {FIELD_TYPES.map((ft) => (
              <option key={ft} value={ft}>
                {tFieldTypes(ft)}
              </option>
            ))}
          </Select>
          <Input
            {...fieldForm.register('options')}
            placeholder={t('optionsPlaceholder')}
            className="w-auto py-1.5 text-sm"
          />
          <label className="flex items-center gap-1.5 text-sm text-ink-soft">
            <input type="checkbox" {...fieldForm.register('required')} className="accent-rust" /> {t('required')}
          </label>
          <Button type="submit" variant="accent" className="px-3 py-1.5 text-xs">
            {t('add')}
          </Button>
        </form>
      )}

      <Card className="mt-3 divide-y divide-line">
        {fields.map((field, index) =>
          editingFieldId === field.id ? (
            <form
              key={field.id}
              onSubmit={editFieldForm.handleSubmit((values) =>
                editField.mutate({ fieldId: field.id, values: { ...values, fieldType: field.fieldType } }),
              )}
              className="flex flex-wrap items-end gap-2 px-4 py-3"
            >
              <Input {...editFieldForm.register('label')} className="w-auto py-1.5 text-sm" />
              {field.fieldType === 'select' && (
                <Input
                  {...editFieldForm.register('options')}
                  placeholder={t('optionsPlaceholder')}
                  className="w-auto py-1.5 text-sm"
                />
              )}
              <label className="flex items-center gap-1.5 text-sm text-ink-soft">
                <input type="checkbox" {...editFieldForm.register('required')} className="accent-rust" /> {t('required')}
              </label>
              <Button type="submit" variant="accent" className="px-3 py-1.5 text-xs" disabled={editField.isPending}>
                {t('save')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="px-3 py-1.5 text-xs"
                onClick={() => setEditingFieldId(null)}
              >
                {t('cancel')}
              </Button>
            </form>
          ) : (
            <div key={field.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex flex-col">
                <button
                  type="button"
                  disabled={index === 0 || reorderFields.isPending}
                  onClick={() => moveField(index, -1)}
                  aria-label={t('moveUp')}
                  className="leading-none text-ink-faint hover:text-ink disabled:opacity-25"
                >
                  ▲
                </button>
                <button
                  type="button"
                  disabled={index === fields.length - 1 || reorderFields.isPending}
                  onClick={() => moveField(index, 1)}
                  aria-label={t('moveDown')}
                  className="leading-none text-ink-faint hover:text-ink disabled:opacity-25"
                >
                  ▼
                </button>
              </div>
              <div className="flex-1">
                <p className="text-ink">
                  {field.label} <span className="font-mono text-xs text-ink-faint">{field.key}</span>
                </p>
                <p className="font-mono text-xs text-ink-soft">
                  {tFieldTypes(field.fieldType)}
                  {field.config.required ? ` · ${t('required')}` : ''}
                </p>
              </div>
              <button
                onClick={() => startEditField(field)}
                className="font-mono text-xs uppercase tracking-wide text-ink-faint hover:text-ink"
              >
                {t('edit')}
              </button>
              <button
                onClick={() => confirmDeleteField(field)}
                className="font-mono text-xs uppercase tracking-wide text-ink-faint hover:text-rust-dark"
              >
                {t('delete')}
              </button>
            </div>
          ),
        )}
        {fields.length === 0 && <p className="px-4 py-6 text-center text-sm text-ink-soft">{t('noFields')}</p>}
      </Card>

      <h2 className="mt-10 font-mono text-xs uppercase tracking-[0.1em] text-ink-soft">{t('entries')}</h2>

      {fields.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">{t('addFieldFirst')}</p>
      ) : (
        <>
          <form
            onSubmit={entryForm.handleSubmit((values) => addEntry.mutate(values))}
            className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-line bg-paper-raised p-4"
          >
            {fields.map((field) => (
              <div key={field.id}>
                <Label className="normal-case tracking-normal">{field.label}</Label>
                <div className="mt-1">
                  <FieldInput field={field} register={entryForm.register} />
                </div>
              </div>
            ))}
            <Button type="submit" variant="accent" className="px-3 py-1.5 text-xs">
              {t('addEntry')}
            </Button>
          </form>
          <FieldError>{entryError}</FieldError>

          <Card className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  {fields.map((f) => (
                    <th
                      key={f.id}
                      className="px-4 py-2.5 font-mono text-[11px] uppercase tracking-wide text-ink-soft"
                    >
                      {f.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries?.map((entry) => (
                  <tr key={entry.id} className="border-b border-line">
                    {fields.map((f) => (
                      <td key={f.id} className="px-4 py-2.5 text-ink">
                        {String(entry.data[f.key] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {entries?.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-ink-soft">{t('noEntries')}</p>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
