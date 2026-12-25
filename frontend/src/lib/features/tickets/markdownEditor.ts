import {
  defaultValueCtx,
  Editor,
  editorViewCtx,
  editorViewOptionsCtx,
  rootCtx,
} from '@milkdown/kit/core';
import type { Ctx } from '@milkdown/kit/ctx';
import { clipboard } from '@milkdown/kit/plugin/clipboard';
import { history } from '@milkdown/kit/plugin/history';
import { listener, listenerConfigCtx, listenerCtx } from '@milkdown/kit/plugin/listener';
import { trailing } from '@milkdown/kit/plugin/trailing';
import {
  commonmark,
  imageSchema,
  linkSchema,
  remarkPreserveEmptyLinePlugin,
} from '@milkdown/kit/preset/commonmark';
import { gfm } from '@milkdown/kit/preset/gfm';
import type { Schemas } from '#lib/shared/api/client.ts';
import { linkOtherImages } from './editorImages.ts';
import { attachmentUrl } from './ticketApi.ts';

import '@milkdown/kit/prose/view/style/prosemirror.css';

type Options = {
  value: string;
  label: string;
  onChange: (markdown: string) => void;
  onSubmit: () => void;
};

/** An editor inside `root` that shows formatted text and reads and writes Markdown. */
export function createMarkdownEditor(root: HTMLElement, options: Options): Promise<Editor> {
  return (
    Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, root);
        ctx.set(defaultValueCtx, options.value);
        // Without a delay, so that what is sent is what is on the screen.
        ctx.set(listenerConfigCtx, { debounce: 0 });
        ctx.get(listenerCtx).markdownUpdated((_, markdown) => {
          options.onChange(markdown.trimEnd());
        });
        ctx.set(editorViewOptionsCtx, {
          attributes: {
            class: 'markdown min-h-20 px-2.5 py-2 outline-none',
            role: 'textbox',
            'aria-multiline': 'true',
            'aria-label': options.label,
          },
          // Ahead of the editor's own keys, where this one leaves a code block.
          handleKeyDown: (_, event) => {
            if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return false;
            options.onSubmit();
            return true;
          },
        });
      })
      // An empty line would be saved as `<br />`, which agents would read in the text.
      .use(commonmark.filter((plugin) => !remarkPreserveEmptyLinePlugin.includes(plugin)))
      .use(gfm)
      .use(history)
      .use(clipboard)
      .use(trailing)
      .use(listener)
      .use(linkOtherImages)
      .create()
  );
}

// The server shows only these in the browser; anything else is a download.
const SHOWN_IMAGES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

/** Puts an uploaded file at the cursor: an image as itself, anything else as a link. */
export const insertAttachment = (key: string, attachment: Schemas['Attachment']) => (ctx: Ctx) => {
  const view = ctx.get(editorViewCtx);
  const { schema } = view.state;
  const url = attachmentUrl(key, attachment.id);
  const name = attachment.fileName;
  const node = SHOWN_IMAGES.has(attachment.contentType)
    ? imageSchema.type(ctx).create({ src: url, alt: name })
    : schema.text(name, [linkSchema.type(ctx).create({ href: url })]);

  view.dispatch(view.state.tr.replaceSelectionWith(node, false).insertText(' ').scrollIntoView());
};
