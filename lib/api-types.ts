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

export interface BoardColumn {
  id: string;
  name: string;
}

export interface Notebook {
  id: string;
  ownerId: string;
  name: string;
  icon: string | null;
  position: number;
  boardColumns: BoardColumn[] | null;
  unassignedColumnName: string | null;
  unassignedColumnHidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoteTag {
  id: string;
  ownerId: string;
  name: string;
  color: string | null;
  createdAt: string;
}

export interface NoteAttachment {
  id: string;
  ownerId: string;
  noteId: string;
  kind: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface Note {
  id: string;
  ownerId: string;
  notebookId: string | null;
  title: string;
  // The BlockNote document is an array of blocks -- kept as `unknown[]` here rather
  // than BlockNote's own `Block[]` type, the same "validated at the API layer, not
  // re-typed 1:1 here" precedent as `Section.automation`/`SectionEntry.data`;
  // components that need BlockNote's real type narrow it themselves via
  // `@blocknote/core`.
  content: unknown[];
  plainText: string;
  boardColumnId: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  tags?: { tag: NoteTag }[];
  attachments?: NoteAttachment[];
}

export interface NoteSearchResult {
  id: string;
  title: string;
  notebookId: string | null;
  boardColumnId: string | null;
  createdAt: string;
  updatedAt: string;
}
