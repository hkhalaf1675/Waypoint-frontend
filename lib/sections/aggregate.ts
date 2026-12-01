import type { SectionEntry, SectionField } from '../api-types';

export const FIELD_AGGREGATES = ['sum', 'avg', 'min', 'max', 'count'] as const;
export type FieldAggregate = (typeof FIELD_AGGREGATES)[number];

function numericValues(entries: SectionEntry[], key: string): number[] {
  const values: number[] = [];
  for (const entry of entries) {
    const raw = entry.data[key];
    if (raw === undefined || raw === null || raw === '') continue;
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isNaN(num)) values.push(num);
  }
  return values;
}

/** Computes one field's aggregate across every entry, skipping missing/non-numeric
 * values. Returns `null` (never `0`/`NaN`) when there's nothing to aggregate, so the
 * UI can render an em dash instead of a misleading number. */
export function computeFieldAggregate(entries: SectionEntry[], field: SectionField): number | null {
  const aggregate = field.config.aggregate as FieldAggregate | undefined;
  if (!aggregate) return null;
  if (aggregate === 'count') {
    return entries.filter((e) => e.data[field.key] !== undefined && e.data[field.key] !== null && e.data[field.key] !== '').length;
  }
  const values = numericValues(entries, field.key);
  if (values.length === 0) return null;
  switch (aggregate) {
    case 'sum':
      return values.reduce((a, b) => a + b, 0);
    case 'avg':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
    default:
      return null;
  }
}

/** Same aggregates, addressed by function name and field key directly -- what the
 * operation-expression evaluator calls for every `fn(fieldKey)` node, independent of
 * whatever `config.aggregate` that field happens to be configured to display. */
export function computeNamedAggregate(entries: SectionEntry[], field: SectionField, fn: FieldAggregate): number | null {
  if (fn === 'count') {
    return entries.filter((e) => e.data[field.key] !== undefined && e.data[field.key] !== null && e.data[field.key] !== '').length;
  }
  const values = numericValues(entries, field.key);
  if (values.length === 0) return null;
  switch (fn) {
    case 'sum':
      return values.reduce((a, b) => a + b, 0);
    case 'avg':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
    default:
      return null;
  }
}
