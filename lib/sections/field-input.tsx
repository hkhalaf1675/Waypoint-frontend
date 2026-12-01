import type { FieldValues, UseFormRegister } from 'react-hook-form';
import type { SectionField } from '@/lib/api-types';
import { Input, Select } from '@/components/ui';

export function optionsToString(field: SectionField): string {
  const options = field.config.options as string[] | undefined;
  return options?.join(', ') ?? '';
}

/** One input per field, chosen by fieldType -- the dynamic-form-from-field-config
 * piece the architecture doc calls out as the hardest part of this page. Shared by
 * the generic entry form and the finance-section entry form (add + inline edit) --
 * same field-type-driven rendering either way, never duplicated. */
export function FieldInput({ field, register }: { field: SectionField; register: UseFormRegister<FieldValues> }) {
  switch (field.fieldType) {
    case 'boolean':
      return <input type="checkbox" {...register(field.key)} className="h-4 w-4 accent-[var(--color-accent-2)]" />;
    case 'number':
    case 'currency':
      return <Input type="number" step="any" {...register(field.key)} className="min-h-0 py-1.5 text-sm font-outlier" />;
    case 'date':
      return <Input type="date" {...register(field.key)} className="min-h-0 py-1.5 text-sm" />;
    case 'select': {
      const options = (field.config.options as string[] | undefined) ?? [];
      return (
        <Select {...register(field.key)} className="min-h-0 py-1.5 text-sm">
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
      return <Input type="text" {...register(field.key)} className="min-h-0 py-1.5 text-sm" />;
  }
}
