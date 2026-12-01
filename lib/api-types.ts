// Hand-synced against the backend for now (architecture doc §3.0 calls this an
// acceptable shortcut before the API has settled) -- replace with openapi-typescript
// codegen against Waypoint-backend's generated openapi.json once the shape stabilizes.

export interface User {
  id: string;
  email: string | null;
  displayName: string | null;
  timezone: string;
  createdAt: string;
}

export type FieldType = 'text' | 'number' | 'currency' | 'date' | 'select' | 'boolean' | 'url';

export interface SectionField {
  id: string;
  sectionId: string;
  key: string;
  label: string;
  fieldType: FieldType;
  config: Record<string, unknown>;
  position: number;
}

export interface SectionOperation {
  id: string;
  label: string;
  expression: string;
}

export interface Section {
  id: string;
  ownerId: string;
  name: string;
  icon: string | null;
  kind: 'todo' | 'calendar' | 'custom' | 'finance';
  position: number;
  automation: { operations: SectionOperation[] } | null;
  fields?: SectionField[];
}

export interface SectionEntry {
  id: string;
  sectionId: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Todo {
  id: string;
  title: string;
  notes: string | null;
  dueAt: string | null;
  done: boolean;
  priority: number;
  sectionId: string | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  recurrenceRule: string | null;
  reminderOffsets: number[];
}

export interface CalendarOccurrence {
  event: CalendarEvent;
  occursAt: string;
}

export interface Subscription {
  id: string;
  plan: 'free' | 'pro';
  status: 'active' | 'past_due' | 'canceled' | 'trialing';
  currentPeriodEnd: string | null;
}
