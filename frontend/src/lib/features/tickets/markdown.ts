import DOMPurify from 'dompurify';
import { Marked } from 'marked';

// Agents write the Markdown, so what it becomes is limited to text, links, lists, tables and
// attached images. No other images: a remote one tells its server when and where a ticket was read.
// No classes or styles, which could cover the page with something that looks like part of it.
const SANITIZE = {
  FORBID_TAGS: ['picture', 'video', 'audio', 'source', 'style', 'svg', 'math', 'form'],
  FORBID_ATTR: ['style', 'class', 'id', 'name', 'srcset'],
};

/** Whether the address is a file attached to a ticket on this server. */
export function isAttachmentPath(address: string): boolean {
  return /^\/api\/tickets\/[A-Za-z0-9-]+\/attachments\/\d+$/.test(address);
}

const purify = DOMPurify();
purify.addHook('afterSanitizeAttributes', (node) => {
  // A link in a ticket opens beside the app, without access to it.
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
  if (node.tagName === 'INPUT' || node.tagName === 'BUTTON') node.remove();
  if (node.tagName === 'IMG' && !isAttachmentPath(node.getAttribute('src') ?? '')) node.remove();
});

const marked = new Marked({
  gfm: true,
  renderer: {
    checkbox: ({ checked }) => (checked ? '☑ ' : '☐ '),
  },
});

/** Safe HTML for Markdown from anyone. */
export function renderMarkdown(source: string): string {
  return purify.sanitize(marked.parse(source, { async: false }), SANITIZE);
}
