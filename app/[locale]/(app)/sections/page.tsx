'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { Section } from '@/lib/api-types';
import { Link } from '@/i18n/navigation';
import { Button, Card, Input, PageHeader, Select } from '@/components/ui';
import { useConfirm } from '@/components/confirm-dialog';

type SectionKindOption = 'custom' | 'finance';
// 'single': one plain amount per entry, no direction -- suits an income-only or an
// expenses-only tracker equally, since the name itself doesn't assume income.
// 'dual': each entry is tagged income/outcome, for a real income-and-expenses ledger.
type FlowMode = 'single' | 'dual';

export default function SectionsPage() {
  const t = useTranslations('sections');
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<SectionKindOption>('custom');
  const [flowMode, setFlowMode] = useState<FlowMode>('single');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const { data: sections, isLoading } = useQuery<Section[]>({
    queryKey: ['sections'],
    queryFn: () => apiFetch<Section[]>('/sections'),
  });

  const createSection = useMutation({
    mutationFn: () =>
      apiFetch<Section>('/sections', {
        method: 'POST',
        body: { name, kind, ...(kind === 'finance' ? { flowMode } : {}) },
      }),
    onSuccess: () => {
      setName('');
      setKind('custom');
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
    <div className="max-w-2xl">
      <PageHeader title={t('title')} description={t('description')} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) createSection.mutate();
        }}
        className="mt-6 flex flex-wrap gap-2"
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('placeholder')}
          className="min-w-0 flex-1"
        />
        <Select
          value={kind}
          onChange={(e) => setKind(e.target.value as SectionKindOption)}
          className="w-auto"
          aria-label={t('kindLabel')}
        >
          <option value="custom">{t('kindCustom')}</option>
          <option value="finance">{t('kindFinance')}</option>
        </Select>
        {kind === 'finance' && (
          <Select
            value={flowMode}
            onChange={(e) => setFlowMode(e.target.value as FlowMode)}
            className="w-auto"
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

      {isLoading ? (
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
              <div key={section.id} className="flex items-center gap-3 px-4 py-3.5">
                <Link href={`/sections/${section.id}`} className="flex-1 text-print hover:underline">
                  {section.name}
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-0 h-8 px-1 text-xs"
                  onClick={() => startEditing(section)}
                >
                  {t('rename')}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="min-h-0 h-8 px-1 text-xs"
                  onClick={() => confirmDelete(section)}
                >
                  {t('delete')}
                </Button>
              </div>
            ),
          )}
          {sections?.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">{t('empty')}</p>}
        </Card>
      )}
    </div>
  );
}
