import type { Ctx } from '@milkdown/kit/ctx';
import { editorViewCtx } from '@milkdown/kit/core';
import { linkSchema } from '@milkdown/kit/preset/commonmark';
import { safeUrl } from './safeUrl.ts';

/** The web address the user meant, also without `https://` in front, or `null`. */
export function typedUrl(value: string): string | null {
  const text = value.trim();
  // `localhost:3000` is a host with a port; `mailto:someone` names another kind of link.
  const hasProtocol = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(text);

  return safeUrl(hasProtocol ? text : `https://${text}`);
}

/** Takes the link off the selection. Answers whether there was one. */
export function removeLink(ctx: Ctx): boolean {
  const view = ctx.get(editorViewCtx);
  const type = linkSchema.type(ctx);
  const { from, to, empty, $from } = view.state.selection;

  if (!empty) {
    if (!view.state.doc.rangeHasMark(from, to, type)) return false;
    view.dispatch(view.state.tr.removeMark(from, to, type));
    return true;
  }
  // With only a cursor, the whole piece of linked text it is in.
  const { node, offset } = $from.parent.childAfter($from.parentOffset);
  if (!node || !type.isInSet(node.marks)) return false;
  const start = $from.start() + offset;
  view.dispatch(view.state.tr.removeMark(start, start + node.nodeSize, type));
  return true;
}

/** Links the selected text, or inserts the address as a link. */
export const addLink = (href: string) => (ctx: Ctx) => {
  const view = ctx.get(editorViewCtx);
  const mark = linkSchema.type(ctx).create({ href });
  const { from, to, empty } = view.state.selection;

  view.dispatch(
    empty
      ? view.state.tr.replaceSelectionWith(view.state.schema.text(href, [mark]), false)
      : view.state.tr.addMark(from, to, mark),
  );
};
