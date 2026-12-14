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
import { FieldInput, optionsToString } from '@/lib/sections/field-input';
import { FINANCE_RESERVED_KEYS } from '@/lib/sections/finance';
import { FIELD_AGGREGATES, computeFieldAggregate, type FieldAggregate } from '@/lib/sections/aggregate';
import { DATE_FILTER_PRESETS, filterEntriesByDate, type DateFilter } from '@/lib/sections/date-filter';
import { Badge, Button, Card, FieldError, Input, Label, PageHeader, Select } from '@/components/ui';
import { LtrDate } from '@/components/ltr-date';
import { FinanceEntriesView } from '@/components/sections/finance-entries-view';
import { DateGroupedEntriesView } from '@/components/sections/date-grouped-entries-view';
import { SectionOperations } from '@/components/sections/section-operations';
import { useConfirm } from '@/components/confirm-dialog';

const FIELD_TYPES: FieldType[] = ['text', 'number', 'currency', 'date', 'select', 'boolean', 'url'];
const AGGREGATE_OPTIONS = ['', ...FIELD_AGGREGATES] as const;

function isNumericType(fieldType: FieldType): boolean {
  return fieldType === 'number' || fieldType === 'currency';
}

const addFieldSchema = z.object({
  key: z.string().min(1).regex(/^[a-z][a-z0-9_]*$/, 'lowercase snake_case'),
  label: z.string().min(1),
  fieldType: z.enum(FIELD_TYPES),
  required: z.boolean(),
  options: z.string().optional(), // comma-separated, only used for "select"
  aggregate: z.enum(AGGREGATE_OPTIONS).optional(),
  groupByDate: z.boolean(),
});
type AddFieldForm = z.infer<typeof addFieldSchema>;

// key and fieldType are immutable after creation (changing the key would orphan
// existing entries' data, which is keyed by it) -- the edit form only ever touches
// label/config, never those two.
const editFieldSchema = z.object({
  label: z.string().min(1),
  required: z.boolean(),
  options: z.string().optional(),
  aggregate: z.enum(AGGREGATE_OPTIONS).optional(),
  groupByDate: z.boolean(),
});
type EditFieldForm = z.infer<typeof editFieldSchema>;

export default function SectionDetailPage() {
  const t = useTranslations('sectionDetail');
  const tFieldTypes = useTranslations('fieldTypes');
  const tAggregates = useTranslations('aggregates');
  const tDateFilter = useTranslations('dateFilter');
  const tCommon = useTranslations('common');
  const confirm = useConfirm();
  const { sectionId } = useParams<{ sectionId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [entryError, setEntryError] = useState<string | null>(null);
  const [showAddField, setShowAddField] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingSection, setEditingSection] = useState(false);
  const [sectionName, setSectionName] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>({ preset: 'all' });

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
  const isFinance = section?.kind === 'finance';
  const groupField = !isFinance ? fields.find((f) => f.config.groupByDate === true) : undefined;
  const filteredEntries = groupField ? filterEntriesByDate(entries ?? [], groupField.key, dateFilter) : (entries ?? []);
  const entrySchema = useSectionSchema(fields);
  const entryForm = useForm({ resolver: zodResolver(entrySchema) });
  const editEntryForm = useForm({ resolver: zodResolver(entrySchema) });

  const fieldForm = useForm<AddFieldForm>({
    resolver: zodResolver(addFieldSchema),
    defaultValues: { key: '', label: '', fieldType: 'text', required: false, options: '', aggregate: '', groupByDate: false },
  });
  const addFieldType = fieldForm.watch('fieldType');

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
            ...(values.aggregate ? { aggregate: values.aggregate } : {}),
            ...(values.fieldType === 'date' ? { groupByDate: values.groupByDate } : {}),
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
            ...(values.aggregate ? { aggregate: values.aggregate } : {}),
            ...(values.fieldType === 'date' ? { groupByDate: values.groupByDate } : {}),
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
      aggregate: (field.config.aggregate as FieldAggregate | undefined) ?? '',
      groupByDate: Boolean(field.config.groupByDate),
    });
  }

  function isReservedField(field: SectionField): boolean {
    return isFinance && (FINANCE_RESERVED_KEYS as readonly string[]).includes(field.key);
  }

  async function confirmDeleteField(field: SectionField) {
    // Mirrors the backend guard (sections.service.ts#removeField) -- defense in
    // depth in case this handler is ever reached despite the button being hidden.
    if (isReservedField(field)) return;
    if (await confirm(t('deleteFieldConfirm', { label: field.label }))) {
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

  const editEntry = useMutation({
    mutationFn: ({ entryId, data }: { entryId: string; data: FieldValues }) =>
      apiFetch(`/sections/${sectionId}/entries/${entryId}`, { method: 'PATCH', body: data }),
    onSuccess: () => {
      setEditingEntryId(null);
      queryClient.invalidateQueries({ queryKey: ['sections', sectionId, 'entries'] });
    },
  });

  const removeEntry = useMutation({
    mutationFn: (entryId: string) => apiFetch(`/sections/${sectionId}/entries/${entryId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sections', sectionId, 'entries'] }),
  });

  function startEditEntry(entry: SectionEntry) {
    setEditingEntryId(entry.id);
    editEntryForm.reset(entry.data);
  }

  async function confirmDeleteEntry(entryId: string) {
    if (await confirm(t('deleteEntryConfirm'))) {
      removeEntry.mutate(entryId);
    }
  }

  function renderEntryValue(field: SectionField, entry: SectionEntry) {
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

  if (!section) return <p className="text-sm text-muted">{t('loading')}</p>;

  return (
    <div className="app-workspace max-w-6xl">
      {editingSection ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (sectionName.trim()) renameSection.mutate(sectionName);
          }}
          className="flex items-end gap-2 border-b border-rule pb-6"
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
          title={section.name}
          action={
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="min-h-0 px-3 py-1.5 text-xs"
                onClick={() => {
                  setEditingSection(true);
                  setSectionName(section.name);
                }}
              >
                {t('rename')}
              </Button>
              <Button
                variant="destructive"
                onClick={async () => {
                  if (await confirm(t('deleteSectionConfirm', { name: section.name }))) {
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
        <h2 className="text-sm text-muted">{t('fields')}</h2>
        <button
          onClick={() => setShowAddField((v) => !v)}
          className="text-sm text-accent-2 underline-offset-4 hover:underline"
        >
          {showAddField ? t('cancel') : t('addField')}
        </button>
      </div>

      {showAddField && (
        <form
          onSubmit={fieldForm.handleSubmit((values) => addField.mutate(values))}
          className="mt-3 rounded-[var(--radius-input)] bg-paper-2 p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0">
              <Label htmlFor="new-field-key">{t('keyPlaceholder')}</Label>
              <Input
                id="new-field-key"
                {...fieldForm.register('key')}
                placeholder={t('keyPlaceholder')}
                autoComplete="off"
                spellCheck={false}
                className="mt-1 min-h-9 py-1.5 text-sm"
              />
            </div>
            <div className="min-w-0">
              <Label htmlFor="new-field-label">{t('labelPlaceholder')}</Label>
              <Input
                id="new-field-label"
                {...fieldForm.register('label')}
                placeholder={t('labelPlaceholder')}
                autoComplete="off"
                className="mt-1 min-h-9 py-1.5 text-sm"
              />
            </div>
            <div className="min-w-0">
              <Label htmlFor="new-field-type">{t('typeLabel')}</Label>
              <Select id="new-field-type" {...fieldForm.register('fieldType')} className="mt-1 min-h-9 py-1.5 text-sm">
                {FIELD_TYPES.map((ft) => (
                  <option key={ft} value={ft}>
                    {tFieldTypes(ft)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="min-w-0">
              <Label htmlFor="new-field-aggregate">{t('aggregateFieldLabel')}</Label>
              <Select id="new-field-aggregate" {...fieldForm.register('aggregate')} className="mt-1 min-h-9 py-1.5 text-sm">
                {AGGREGATE_OPTIONS.filter((a) => a === '' || a === 'count' || isNumericType(addFieldType)).map((a) => (
                  <option key={a || 'none'} value={a}>
                    {tAggregates(a || 'none')}
                  </option>
                ))}
              </Select>
            </div>
            {addFieldType === 'select' && (
              <div className="min-w-0 sm:col-span-2 lg:col-span-4">
                <Label htmlFor="new-field-options">{t('optionsPlaceholder')}</Label>
                <Input
                  id="new-field-options"
                  {...fieldForm.register('options')}
                  placeholder={t('optionsPlaceholder')}
                  autoComplete="off"
                  className="mt-1 min-h-9 py-1.5 text-sm"
                />
              </div>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex min-h-9 items-center gap-1.5 text-sm text-muted">
                <input type="checkbox" {...fieldForm.register('required')} className="h-4 w-4 accent-[var(--color-accent-2)]" />
                {t('required')}
              </label>
              {addFieldType === 'date' && (
                <label className="flex min-h-9 items-center gap-1.5 text-sm text-muted">
                  <input
                    type="checkbox"
                    {...fieldForm.register('groupByDate')}
                    disabled={!!groupField}
                    className="h-4 w-4 accent-[var(--color-accent-2)] disabled:cursor-not-allowed disabled:opacity-55"
                  />
                  {t('groupByDateLabel')}
                  {groupField && <span className="text-xs">{t('groupByDateTaken', { label: groupField.label })}</span>}
                </label>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowAddField(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" variant="accent" className="min-h-10 px-3 text-sm">
                {t('addFieldSubmit')}
              </Button>
            </div>
          </div>
        </form>
      )}

      <Card className="mt-3 divide-y divide-rule">
        {fields.map((field, index) =>
          editingFieldId === field.id ? (
            <form
              key={field.id}
              onSubmit={editFieldForm.handleSubmit((values) =>
                editField.mutate({ fieldId: field.id, values: { ...values, fieldType: field.fieldType } }),
              )}
              className="px-4 py-3"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="min-w-0">
                  <Label htmlFor={`edit-field-label-${field.id}`}>{t('labelPlaceholder')}</Label>
                  <Input
                    id={`edit-field-label-${field.id}`}
                    {...editFieldForm.register('label')}
                    autoComplete="off"
                    className="mt-1 min-h-9 py-1.5 text-sm"
                  />
                </div>
                <div className="min-w-0">
                  <Label htmlFor={`edit-field-aggregate-${field.id}`}>{t('aggregateFieldLabel')}</Label>
                  <Select
                    id={`edit-field-aggregate-${field.id}`}
                    {...editFieldForm.register('aggregate')}
                    className="mt-1 min-h-9 py-1.5 text-sm"
                  >
                    {AGGREGATE_OPTIONS.filter((a) => a === '' || a === 'count' || isNumericType(field.fieldType)).map((a) => (
                      <option key={a || 'none'} value={a}>
                        {tAggregates(a || 'none')}
                      </option>
                    ))}
                  </Select>
                </div>
                {field.fieldType === 'select' && (
                  <div className="min-w-0">
                    <Label htmlFor={`edit-field-options-${field.id}`}>{t('optionsPlaceholder')}</Label>
                    <Input
                      id={`edit-field-options-${field.id}`}
                      {...editFieldForm.register('options')}
                      placeholder={t('optionsPlaceholder')}
                      autoComplete="off"
                      className="mt-1 min-h-9 py-1.5 text-sm"
                    />
                  </div>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex min-h-9 items-center gap-1.5 text-sm text-muted">
                    <input
                      type="checkbox"
                      {...editFieldForm.register('required')}
                      className="h-4 w-4 accent-[var(--color-accent-2)]"
                    />
                    {t('required')}
                  </label>
                  {field.fieldType === 'date' && (
                    <label className="flex min-h-9 items-center gap-1.5 text-sm text-muted">
                      <input
                        type="checkbox"
                        {...editFieldForm.register('groupByDate')}
                        disabled={!!groupField && groupField.id !== field.id}
                        className="h-4 w-4 accent-[var(--color-accent-2)] disabled:cursor-not-allowed disabled:opacity-55"
                      />
                      {t('groupByDateLabel')}
                      {groupField && groupField.id !== field.id && (
                        <span className="text-xs">{t('groupByDateTaken', { label: groupField.label })}</span>
                      )}
                    </label>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" onClick={() => setEditingFieldId(null)}>
                    {t('cancel')}
                  </Button>
                  <Button
                    type="submit"
                    variant="accent"
                    className="min-h-9 px-3 py-1.5 text-sm"
                    disabled={editField.isPending}
                  >
                    {t('save')}
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div key={field.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex flex-col">
                <button
                  type="button"
                  disabled={index === 0 || reorderFields.isPending}
                  onClick={() => moveField(index, -1)}
                  aria-label={t('moveUp')}
                  className="leading-none text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-55"
                >
                  ▲
                </button>
                <button
                  type="button"
                  disabled={index === fields.length - 1 || reorderFields.isPending}
                  onClick={() => moveField(index, 1)}
                  aria-label={t('moveDown')}
                  className="leading-none text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-55"
                >
                  ▼
                </button>
              </div>
              <div className="flex-1">
                <p className="text-ink">
                  {field.label} <span className="font-outlier text-xs text-muted">{field.key}</span>
                </p>
                <p className="text-xs text-muted">
                  {tFieldTypes(field.fieldType)}
                  {field.config.required ? ` · ${t('required')}` : ''}
                </p>
              </div>
              <button
                onClick={() => startEditField(field)}
                className="text-sm text-muted hover:text-ink"
              >
                {t('edit')}
              </button>
              {isReservedField(field) ? (
                <Badge tone="neutral">{t('reservedFieldBadge')}</Badge>
              ) : (
                <button
                  onClick={() => confirmDeleteField(field)}
                  className="text-sm text-error underline-offset-4 hover:underline"
                >
                  {t('delete')}
                </button>
              )}
            </div>
          ),
        )}
        {fields.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">{t('noFields')}</p>}
      </Card>

      {isFinance ? (
        <FinanceEntriesView sectionId={sectionId} fields={fields} entries={entries ?? []} />
      ) : (
        <>
          <h2 className="mt-10 text-sm text-muted">{t('entries')}</h2>

          {fields.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t('addFieldFirst')}</p>
          ) : (
            <>
              <form
                onSubmit={entryForm.handleSubmit((values) => addEntry.mutate(values))}
                className="mt-3 flex flex-wrap items-end gap-3 rounded-[var(--radius-input)] bg-paper-2 p-4"
              >
                {fields.map((field) => (
                  <div key={field.id}>
                    <Label>{field.label}</Label>
                    <div className="mt-1">
                      <FieldInput field={field} register={entryForm.register} />
                    </div>
                  </div>
                ))}
                <Button type="submit" variant="accent" className="min-h-0 px-3 py-1.5 text-xs">
                  {t('addEntry')}
                </Button>
              </form>
              <FieldError>{entryError}</FieldError>

              {groupField && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {DATE_FILTER_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDateFilter((f) => ({ preset, from: f.from, to: f.to }))}
                      className={`rounded-[var(--radius-pill)] px-3 py-1.5 text-sm transition-colors duration-[var(--dur-short)] ${
                        dateFilter.preset === preset ? 'bg-board text-board-type' : 'bg-paper-2 text-muted hover:text-ink'
                      }`}
                    >
                      {tDateFilter(preset)}
                    </button>
                  ))}
                  {dateFilter.preset === 'custom' && (
                    <div className="flex items-center gap-2">
                      <Input
                        type="date"
                        value={dateFilter.from ?? ''}
                        onChange={(e) => setDateFilter((f) => ({ ...f, preset: 'custom', from: e.target.value }))}
                        className="min-h-9 py-1.5 text-sm"
                      />
                      <span className="text-sm text-muted">{tDateFilter('to')}</span>
                      <Input
                        type="date"
                        value={dateFilter.to ?? ''}
                        onChange={(e) => setDateFilter((f) => ({ ...f, preset: 'custom', to: e.target.value }))}
                        className="min-h-9 py-1.5 text-sm"
                      />
                    </div>
                  )}
                </div>
              )}

              {groupField ? (
                <div className="mt-3">
                  <DateGroupedEntriesView
                    sectionId={sectionId}
                    fields={fields}
                    entries={filteredEntries}
                    dateFieldKey={groupField.key}
                  />
                </div>
              ) : (
                <Card className="mt-4 overflow-x-auto">
                  <table className="data-table w-full text-sm">
                    <thead>
                      <tr className="border-b border-rule text-left">
                        {fields.map((f) => (
                          <th key={f.id} className="whitespace-nowrap px-4 py-2.5 text-sm text-muted">
                            {f.label}
                          </th>
                        ))}
                        <th className="whitespace-nowrap px-4 py-2.5" />
                      </tr>
                    </thead>
                    <tbody>
                      {entries?.map((entry) =>
                        editingEntryId === entry.id ? (
                          <tr key={entry.id} className="border-b border-rule bg-paper-2">
                            <td colSpan={fields.length + 1} className="p-3">
                              <form
                                onSubmit={editEntryForm.handleSubmit((values) =>
                                  editEntry.mutate({ entryId: entry.id, data: values }),
                                )}
                                className="flex flex-wrap items-end gap-3"
                              >
                                {fields.map((field) => (
                                  <div key={field.id}>
                                    <Label>{field.label}</Label>
                                    <div className="mt-1">
                                      <FieldInput field={field} register={editEntryForm.register} />
                                    </div>
                                  </div>
                                ))}
                                <Button
                                  type="submit"
                                  variant="accent"
                                  className="min-h-9 px-3 py-1.5 text-sm"
                                  disabled={editEntry.isPending}
                                >
                                  {t('save')}
                                </Button>
                                <Button type="button" variant="ghost" onClick={() => setEditingEntryId(null)}>
                                  {t('cancel')}
                                </Button>
                              </form>
                            </td>
                          </tr>
                        ) : (
                          <tr key={entry.id} className="border-b border-rule">
                            {fields.map((f) => (
                              <td key={f.id} className="px-4 py-2.5 text-ink">
                                {renderEntryValue(f, entry)}
                              </td>
                            ))}
                            <td className="whitespace-nowrap px-4 py-2.5 text-end">
                              <button
                                onClick={() => startEditEntry(entry)}
                                className="text-sm text-muted hover:text-ink"
                              >
                                {t('edit')}
                              </button>
                              <button
                                onClick={() => confirmDeleteEntry(entry.id)}
                                className="ms-3 text-sm text-error underline-offset-4 hover:underline"
                              >
                                {t('delete')}
                              </button>
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                    {fields.some((f) => f.config.aggregate) && (
                      <tfoot>
                        <tr className="border-t border-rule">
                          {fields.map((f, i) => {
                            const value = f.config.aggregate ? computeFieldAggregate(filteredEntries, f) : null;
                            return (
                              <td key={f.id} className="px-4 py-2.5 text-muted">
                                {i === 0 && <span className="me-2 text-xs">{t('totalsRowLabel')}</span>}
                                {value !== null && (
                                  <span dir="ltr" className="font-outlier text-ink">
                                    {value.toFixed(2)}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                  {entries?.length === 0 && (
                    <p className="px-4 py-8 text-center text-sm text-muted">{t('noEntries')}</p>
                  )}
                </Card>
              )}

              {groupField && fields.some((f) => f.config.aggregate) && (
                <div className="mt-3 flex flex-wrap gap-4 rounded-[var(--radius-input)] bg-paper-2 px-4 py-3 text-sm">
                  <span className="text-xs text-muted">{t('totalsRowLabel')}</span>
                  {fields
                    .filter((f) => f.config.aggregate)
                    .map((f) => {
                      const value = computeFieldAggregate(filteredEntries, f);
                      return (
                        <span key={f.id}>
                          <span className="text-muted">{f.label}: </span>
                          {value !== null && (
                            <span dir="ltr" className="font-outlier text-ink">
                              {value.toFixed(2)}
                            </span>
                          )}
                        </span>
                      );
                    })}
                </div>
              )}

              <SectionOperations section={section} entries={filteredEntries} />
            </>
          )}
        </>
      )}
    </div>
  );
}
