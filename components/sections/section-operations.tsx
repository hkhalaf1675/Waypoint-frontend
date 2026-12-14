'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api-client';
import type { Section, SectionEntry, SectionOperation } from '@/lib/api-types';
import {
  evaluateOperationExpression,
  validateOperationExpression,
  OperationExpressionError,
} from '@/lib/sections/operation-expression';
import { Button, Card, Input, Label } from '@/components/ui';
import { useConfirm } from '@/components/confirm-dialog';

function formatResult(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(2);
}

function safeEvaluate(expression: string, entries: SectionEntry[], fields: Section['fields']): string {
  try {
    return formatResult(evaluateOperationExpression(expression, entries, fields ?? []));
  } catch {
    return '—';
  }
}

/** A section-level "Operations" card: named formulas over the section's own numeric
 * fields (e.g. Net = sum(income) - sum(outcome)), stored in Section.automation and
 * computed entirely client-side against already-fetched entries, same precedent as
 * Finance's totals. Only shown for sections that have at least one aggregable field
 * or at least one operation already saved. */
export function SectionOperations({ section, entries }: { section: Section; entries: SectionEntry[] }) {
  const t = useTranslations('sectionOperations');
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const fields = section.fields ?? [];
  const operations = section.automation?.operations ?? [];
  const [editingId, setEditingId] = useState<string | null>(null); // 'new' while adding
  const [label, setLabel] = useState('');
  const [expression, setExpression] = useState('');
  const [error, setError] = useState<string | null>(null);

  const saveOperations = useMutation({
    mutationFn: (next: SectionOperation[]) =>
      apiFetch<Section>(`/sections/${section.id}`, {
        method: 'PATCH',
        body: { automation: { operations: next } },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sections', section.id] });
      stopEditing();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t('invalidExpression', { message: String(err) })),
  });

  function stopEditing() {
    setEditingId(null);
    setLabel('');
    setExpression('');
    setError(null);
  }

  function startAdd() {
    setEditingId('new');
    setLabel('');
    setExpression('');
    setError(null);
  }

  function startEdit(op: SectionOperation) {
    setEditingId(op.id);
    setLabel(op.label);
    setExpression(op.expression);
    setError(null);
  }

  function submit() {
    try {
      validateOperationExpression(expression, fields);
    } catch (err) {
      setError(err instanceof OperationExpressionError ? err.message : String(err));
      return;
    }
    const id = editingId === 'new' ? crypto.randomUUID() : editingId!;
    const next =
      editingId === 'new'
        ? [...operations, { id, label, expression }]
        : operations.map((o) => (o.id === id ? { ...o, label, expression } : o));
    saveOperations.mutate(next);
  }

  async function remove(op: SectionOperation) {
    if (await confirm(t('deleteConfirm', { label: op.label }))) {
      saveOperations.mutate(operations.filter((o) => o.id !== op.id));
    }
  }

  const aggregableFields = fields.filter((f) => f.fieldType === 'number' || f.fieldType === 'currency');
  if (aggregableFields.length === 0 && operations.length === 0) return null;

  const form = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-wrap items-end gap-2 px-4 py-3"
    >
      <div>
        <Label>{t('labelPlaceholder')}</Label>
        <Input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t('labelPlaceholder')}
          className="mt-1 w-auto min-h-0 py-1.5 text-sm"
          autoFocus
        />
      </div>
      <div className="flex-1">
        <Label>{t('expressionPlaceholder')}</Label>
        <Input
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          placeholder={t('expressionPlaceholder')}
          dir="ltr"
          className="mt-1 min-h-0 py-1.5 font-outlier text-sm"
        />
      </div>
      <Button type="submit" variant="accent" className="min-h-0 px-3 py-1.5 text-xs" disabled={saveOperations.isPending}>
        {t('save')}
      </Button>
      <Button type="button" variant="ghost" onClick={stopEditing}>
        {t('cancel')}
      </Button>
    </form>
  );

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between">
        <h2 className="text-sm text-muted">{t('title')}</h2>
        {editingId === null && (
          <button onClick={startAdd} className="text-sm text-accent-2 underline-offset-4 hover:underline">
            {t('addOperation')}
          </button>
        )}
      </div>
      <p className="mt-1.5 text-xs text-muted">{t('expressionHelp')}</p>
      {error && <p className="mt-1.5 text-sm text-accent-2">{error}</p>}

      <Card className="mt-3 divide-y divide-rule">
        {operations.map((op) =>
          editingId === op.id ? (
            <div key={op.id}>{form}</div>
          ) : (
            <div key={op.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1">
                <p className="text-ink">{op.label}</p>
                <p dir="ltr" className="font-outlier text-xs text-muted">
                  {op.expression}
                </p>
              </div>
              <span dir="ltr" className="font-outlier text-ink">
                {safeEvaluate(op.expression, entries, fields)}
              </span>
              <button onClick={() => startEdit(op)} className="text-sm text-muted hover:text-ink">
                {t('edit')}
              </button>
              <button onClick={() => remove(op)} className="text-sm text-error underline-offset-4 hover:underline">
                {t('delete')}
              </button>
            </div>
          ),
        )}
        {editingId === 'new' && <div>{form}</div>}
        {operations.length === 0 && editingId !== 'new' && (
          <p className="px-4 py-6 text-center text-sm text-muted">{t('noOperations')}</p>
        )}
      </Card>
    </div>
  );
}
