import { z, type ZodType } from 'zod';
import type { SectionField } from '../api-types';

// Mirrors Waypoint-backend's src/modules/sections/field-schema.builder.ts field-by-field
// (same field-type -> schema mapping) so client-side validation never drifts from what
// the server will actually accept. Not literally shared code across repos (architecture
// doc §4.2) -- kept 1:1 by hand.

interface BaseConfig {
  required?: boolean;
  aggregate?: 'sum' | 'avg' | 'min' | 'max' | 'count';
  groupByDate?: boolean;
}
interface TextConfig extends BaseConfig {
  maxLength?: number;
}
interface NumberConfig extends BaseConfig {
  min?: number;
  max?: number;
}
interface SelectConfig extends BaseConfig {
  options: string[];
}

function asConfig<T>(config: unknown): T {
  return (typeof config === 'object' && config !== null ? config : {}) as T;
}

function fieldToZod(field: SectionField): ZodType {
  switch (field.fieldType) {
    case 'text': {
      const config = asConfig<TextConfig>(field.config);
      return config.maxLength ? z.string().max(config.maxLength) : z.string();
    }
    case 'url':
      return z.string().url();
    case 'number':
    case 'currency': {
      const config = asConfig<NumberConfig>(field.config);
      let schema = z.coerce.number();
      if (config.min !== undefined) schema = schema.min(config.min);
      if (config.max !== undefined) schema = schema.max(config.max);
      return schema;
    }
    case 'date':
      return z.string().min(1);
    case 'boolean':
      return z.coerce.boolean();
    case 'select': {
      const config = asConfig<SelectConfig>(field.config);
      return config.options?.length ? z.enum(config.options as [string, ...string[]]) : z.string();
    }
    default:
      return z.unknown();
  }
}

/** Builds a react-hook-form-ready Zod schema from a section's current field list. */
export function buildSectionEntrySchema(fields: SectionField[]) {
  const shape: Record<string, ZodType> = {};
  for (const field of fields) {
    const config = asConfig<BaseConfig>(field.config);
    const schema = fieldToZod(field);
    shape[field.key] = config.required ? schema : schema.optional();
  }
  return z.object(shape);
}
