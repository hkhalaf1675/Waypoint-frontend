'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { FieldType, Section } from '@/lib/api-types';
import { Link } from '@/i18n/navigation';
import { Button, Card, EmptyState, Input, PageHeader, Select } from '@/components/ui';
import { useConfirm } from '@/components/confirm-dialog';

type SectionTemplate = 'blank' | 'reading' | 'watchlist' | 'trades' | 'finance';
type TemplateField = { key: string; label: string; fieldType: FieldType; config?: Record<string, unknown> };
const TEMPLATE_FIELDS: Record<Exclude<SectionTemplate, 'blank' | 'finance'>, TemplateField[]> = {
  reading: [
    { key: 'title', label: 'Title', fieldType: 'text', config: { required: true } },
    { key: 'author', label: 'Author', fieldType: 'text' },
    { key: 'status', label: 'Status', fieldType: 'select', config: { options: ['To read', 'Reading', 'Finished'] } },
    { key: 'rating', label: 'Rating', fieldType: 'number' },
  ],
  watchlist: [
    { key: 'item', label: 'Item', fieldType: 'text', config: { required: true } },
    { key: 'target_price', label: 'Target price', fieldType: 'currency' },
    { key: 'current_price', label: 'Current price', fieldType: 'currency' },
    { key: 'checked_on', label: 'Checked on', fieldType: 'date' },
  ],
  trades: [
    { key: 'date', label: 'Date', fieldType: 'date', config: { required: true, groupByDate: true } },
    { key: 'symbol', label: 'Symbol', fieldType: 'text', config: { required: true } },
    { key: 'side', label: 'Side', fieldType: 'select', config: { options: ['Buy', 'Sell'] } },
    { key: 'quantity', label: 'Quantity', fieldType: 'number' },
    { key: 'price', label: 'Price', fieldType: 'currency' },
  ],
};
// 'single': one plain amount per entry, no direction -- suits an income-only or an
// expenses-only tracker equally, since the name itself doesn't assume income.
// 'dual': each entry is tagged income/outcome, for a real income-and-expenses ledger.
type FlowMode = 'single' | 'dual';

export default function SectionsPage() {
  const t = useTranslations('sections');
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<SectionTemplate>('blank');
  const [flowMode, setFlowMode] = useState<FlowMode>('single');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const { data: allSections, isLoading, isError } = useQuery<Section[]>({
    queryKey: ['sections'],
    queryFn: () => apiFetch<Section[]>('/sections'),
  });
  // Todo topics are also Section rows (kind: 'todo'), managed from the Todos page --
  // keep this list focused on custom/finance sections only.
  const sections = allSections?.filter((section) => section.kind === 'custom' || section.kind === 'finance');

  const createSection = useMutation({
    mutationFn: async () => {
      const section = await apiFetch<Section>('/sections', {
        method: 'POST',
        body: { name: name.trim(), kind: template === 'finance' ? 'finance' : 'custom', ...(template === 'finance' ? { flowMode } : {}) },
      });
      const fields = template === 'blank' || template === 'finance' ? [] : TEMPLATE_FIELDS[template];
      for (const [position, field] of fields.entries()) {
        await apiFetch(`/sections/${section.id}/fields`, {
          method: 'POST',
          body: { ...field, label: t(`field_${field.key}`), position, config: field.config ?? {} },
        });
      }
      return section;
    },
    onSuccess: () => {
      setName('');
      setTemplate('blank');
      setFlowMode('single');
      queryClient.invalidateQueries({ queryKey: ['sections'] });
    },
  });

  const renameSection = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      apiFetch<Section>(`/sections/${id}`, { method: 'PATCH', body: { name } }),
    onSuccess: () => {
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['sections'] });
    },
  });

  const removeSection = useMutation({
    mutationFn: (id: string) => apiFetch(`/sections/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sections'] }),
  });

  function startEditing(section: Section) {
    setEditingId(section.id);
    setEditName(section.name);
  }

  async function confirmDelete(section: Section) {
    if (await confirm(t('deleteConfirm', { name: section.name }))) {
      removeSection.mutate(section.id);
    }
  }

  return (
    <div className="app-workspace max-w-5xl">
      <PageHeader title={t('title')} description={t('description')} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) createSection.mutate();
        }}
        className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap"
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('placeholder')}
          aria-label={t('placeholder')}
          className="min-w-0 flex-1"
        />
        <Select
          value={template}
          onChange={(e) => setTemplate(e.target.value as SectionTemplate)}
          className="w-full sm:w-auto"
          aria-label={t('templateLabel')}
        >
          <option value="blank">{t('templateBlank')}</option>
          <option value="reading">{t('templateReading')}</option>
          <option value="watchlist">{t('templateWatchlist')}</option>
          <option value="trades">{t('templateTrades')}</option>
          <option value="finance">{t('templateFinance')}</option>
        </Select>
        {template === 'finance' && (
          <Select
            value={flowMode}
            onChange={(e) => setFlowMode(e.target.value as FlowMode)}
            className="w-full sm:w-auto"
            aria-label={t('flowModeLabel')}
          >
            <option value="single">{t('flowModeSingle')}</option>
            <option value="dual">{t('flowModeDual')}</option>
          </Select>
        )}
        <Button type="submit" variant="accent" disabled={createSection.isPending}>
          {t('create')}
        </Button>
      </form>

      {template !== 'blank' && (
        <Card className="mt-3 p-4" aria-live="polite">
          <p className="text-sm font-medium text-print">{t('templatePreview')}</p>
          <p className="mt-1 text-sm text-muted">
            {template === 'finance' ? t('previewFinance', { mode: t(flowMode === 'dual' ? 'flowModeDual' : 'flowModeSingle') }) :
              (TEMPLATE_FIELDS[template].map((field) => `${t(`field_${field.key}`)} (${t(`fieldType_${field.fieldType}`)})`).join(' · '))}
          </p>
        </Card>
      )}

      <p className="mt-2 min-h-5 text-sm text-muted" role="status" aria-live="polite">
        {createSection.isSuccess || renameSection.isSuccess || removeSection.isSuccess ? t('actionSaved') : ''}
      </p>
      {(createSection.isError || renameSection.isError || removeSection.isError) && (
        <p className="mt-2 text-sm text-error" role="alert">{t('actionFailed')}</p>
      )}

      {isError ? (
        <p className="mt-6 text-sm text-error" role="alert">{t('loadError')}</p>
      ) : isLoading ? (
        <p className="mt-6 text-sm text-muted">{t('loading')}</p>
      ) : (
        <Card className="mt-6 divide-y divide-rule">
          {sections?.map((section) =>
            editingId === section.id ? (
              <form
                key={section.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editName.trim()) renameSection.mutate({ id: section.id, name: editName });
                }}
                className="flex items-center gap-2 px-4 py-2.5"
              >
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="min-h-0 min-w-0 flex-1 py-1.5 text-sm"
                  autoFocus
                />
                <Button
                  type="submit"
                  variant="accent"
                  className="min-h-0 h-8 px-3 text-xs"
                  disabled={renameSection.isPending}
                >
                  {t('save')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-0 h-8 px-1 text-xs"
                  onClick={() => setEditingId(null)}
                >
                  {t('cancel')}
                </Button>
              </form>
            ) : (
              <div key={section.id} className="app-list-row flex flex-wrap items-center gap-2 px-4 py-3.5 sm:flex-nowrap sm:gap-3">
                <Link href={`/sections/${section.id}`} className="flex-1 text-print hover:underline">
                  {section.name}
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-10 px-3 text-xs"
                  onClick={() => startEditing(section)}
                >
                  {t('rename')}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="min-h-10 px-3 text-xs"
                  onClick={() => confirmDelete(section)}
                >
                  {t('delete')}
                </Button>
              </div>
            ),
          )}
          {sections?.length === 0 && <EmptyState>{t('empty')}</EmptyState>}
        </Card>
      )}
    </div>
  );
}
