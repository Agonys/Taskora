import { imageSchema, linkSchema } from '@milkdown/kit/preset/commonmark';
import { Plugin } from '@milkdown/kit/prose/state';
import { $prose, $remark } from '@milkdown/kit/utils';
import { isAttachmentPath } from './markdown.ts';

// Comments show no other images (see markdown.ts), so however one gets in, it becomes a link
// instead of seeming to be part of the comment.

type MarkdownNode = {
  type: string;
  url?: string;
  alt?: string | null;
  value?: string;
  children?: MarkdownNode[];
};

function linkImages(node: MarkdownNode) {
  if (node.type === 'image' && !isAttachmentPath(node.url ?? '')) {
    node.type = 'link';
    node.children = [{ type: 'text', value: node.alt || node.url || 'image' }];
    return;
  }
  node.children?.forEach(linkImages);
}

// In pasted Markdown, before anything is drawn: a remote image is fetched as soon as it is.
const linkMarkdownImages = $remark('link-other-images', () => () => linkImages);

// Typed or pasted from a web page.
const linkEditorImages = $prose(
  (ctx) =>
    new Plugin({
      appendTransaction: (transactions, _, state) => {
        if (!transactions.some((transaction) => transaction.docChanged)) return null;

        const image = imageSchema.type(ctx);
        const change = state.tr;
        state.doc.descendants((node, position) => {
          if (node.type !== image) return;
          const source = String(node.attrs['src']);
          if (isAttachmentPath(source)) return;
          const text = String(node.attrs['alt']) || source || 'image';
          const link = linkSchema.type(ctx).create({ href: source });
          change.replaceWith(
            change.mapping.map(position),
            change.mapping.map(position + node.nodeSize),
            state.schema.text(text, [...node.marks, link]),
          );
        });
        return change.docChanged ? change : null;
      },
    }),
);

export const linkOtherImages = [linkMarkdownImages, linkEditorImages].flat();
