import { useMemo } from 'react';
import type { SectionField } from '../api-types';
import { buildSectionEntrySchema } from './field-schema';

export function useSectionSchema(fields: SectionField[] | undefined) {
  return useMemo(() => buildSectionEntrySchema(fields ?? []), [fields]);
}
