import { BlockNoteSchema, createStyleSpec, defaultStyleSpecs } from '@blocknote/core';

// BlockNote ships bold/italic/underline/strike/textColor/backgroundColor out of the
// box but no font-size mark -- added here as a custom style on top of the defaults
// (passing `styleSpecs` replaces the defaults entirely, so they're spread back in).
const fontSize = createStyleSpec({ type: 'fontSize', propSchema: 'string' } as const, {
  render: (value) => {
    const dom = document.createElement('span');
    dom.style.fontSize = value;
    return { dom, contentDOM: dom };
  },
});

export const noteSchema = BlockNoteSchema.create({
  styleSpecs: { ...defaultStyleSpecs, fontSize },
});
