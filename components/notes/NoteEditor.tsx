'use client';

import { useEffect, useRef } from 'react';
import {
  FormattingToolbar,
  getFormattingToolbarItems,
  useBlockNoteEditor,
  useComponentsContext,
  useCreateBlockNote,
  useEditorState,
  usePortalElement,
} from '@blocknote/react';
import { BlockNoteView } from '@blocknote/shadcn';
import type { Block, BlockNoteEditor } from '@blocknote/core';
import '@blocknote/core/fonts/inter.css';
import { noteSchema } from './blocknote-schema';
import { apiFetch, API_URL } from '@/lib/api-client';
import { getAccessToken } from '@/lib/auth/token-store';
import type { Note, NoteAttachment } from '@/lib/api-types';

const FONT_SIZES = ['14px', '16px', '18px', '20px', '24px', '32px'];

function FontSizeSelect() {
  const Components = useComponentsContext()!;
  const editor = useBlockNoteEditor<typeof noteSchema.blockSchema, typeof noteSchema.inlineContentSchema, typeof noteSchema.styleSchema>();

  const activeSize = useEditorState({
    editor,
    selector: ({ editor }) => editor.getActiveStyles().fontSize,
  });
  const portalElement = usePortalElement();

  if (!editor.isEditable) {
    return null;
  }

  return (
    <Components.FormattingToolbar.Select
      className="bn-select"
      portalElement={portalElement}
      items={[
        // The skin's Select renders nothing when no item is selected, so a
        // "Default" entry is required to keep the control visible/openable
        // before any size has been applied -- without it there'd be no way
        // to ever pick the first size.
        {
          text: 'Default',
          icon: null,
          isSelected: !activeSize,
          onClick: () => {
            editor.focus();
            if (typeof activeSize === 'string') {
              editor.removeStyles({ fontSize: activeSize });
            }
          },
        },
        ...FONT_SIZES.map((size) => ({
          text: size,
          icon: null,
          isSelected: activeSize === size,
          onClick: () => {
            editor.focus();
            editor.addStyles({ fontSize: size });
          },
        })),
      ]}
    />
  );
}

async function fetchAuthorizedBlob(path: string): Promise<string> {
  const accessToken = getAccessToken();
  const res = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });
  if (!res.ok) {
    throw new Error('Failed to load attachment');
  }
  return URL.createObjectURL(await res.blob());
}

export interface NoteEditorProps {
  note: Note;
  onChange: (content: Block<typeof noteSchema.blockSchema, typeof noteSchema.inlineContentSchema, typeof noteSchema.styleSchema>[]) => void;
}

export function NoteEditor({ note, onChange }: NoteEditorProps) {
  // Every resolveFileUrl call below allocates a blob URL that stays alive (and its
  // backing memory with it) until explicitly revoked -- URL.createObjectURL has no
  // automatic lifetime. Tracked per note.id and revoked on the same dependency the
  // editor itself is recreated on, so switching notes or leaving the page can't leak.
  const objectUrlsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, [note.id]);

  const editor = useCreateBlockNote(
    {
      schema: noteSchema,
      // The BlockNote document is validated structurally at the API boundary (see
      // `lib/api-types.ts`), not re-typed here -- cast once at the editor's input edge.
      initialContent: note.content.length ? (note.content as never) : undefined,
      uploadFile: async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        const attachment = await apiFetch<NoteAttachment>(`/notes/${note.id}/attachments`, {
          method: 'POST',
          body: formData,
        });
        // Stored on the block as a stable, authenticated-only API path -- never a
        // publicly fetchable URL. `resolveFileUrl` below turns it into something a
        // plain <img>/<a> tag can load, each time it's about to be displayed.
        return `/notes/${note.id}/attachments/${attachment.id}/file`;
      },
      resolveFileUrl: async (url) => {
        if (!url.startsWith('/notes/')) {
          return url;
        }
        const blobUrl = await fetchAuthorizedBlob(url);
        objectUrlsRef.current.add(blobUrl);
        return blobUrl;
      },
    },
    [note.id],
  );

  return (
    <div className="note-editor">
      <BlockNoteView
        editor={editor}
        theme="light"
        formattingToolbar={false}
        onChange={(editorInstance: BlockNoteEditor) => onChange(editorInstance.document as never)}
      >
        {/* A persistent toolbar instead of BlockNote's default selection-triggered
         * floating one: `BlockNoteView` always renders this `children` slot after
         * the contenteditable in the DOM (see `app/tokens.css`'s `.note-editor
         * .bn-container` rule for why that's required -- it's what gives this
         * component access to BlockNote's component/editor context), so it's
         * pulled to the visual top with flex `order` rather than DOM order, and
         * kept onscreen while scrolling with `position: sticky` on the same
         * element -- never a global `position: fixed`, so it only sticks within
         * this note's own editor area, never over the page's title/metadata
         * above it or any other page. */}
        <div className="note-toolbar">
          <FormattingToolbar>
            {getFormattingToolbarItems()}
            <FontSizeSelect />
          </FormattingToolbar>
        </div>
      </BlockNoteView>
    </div>
  );
}
