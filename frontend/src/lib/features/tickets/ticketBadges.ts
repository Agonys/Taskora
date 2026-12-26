import type { Schemas } from '#lib/shared/api/client.ts';
import { STATUS_DOTS } from './fields.ts';

/** What a badge shows, by ticket key. A key that isn't in here stays as it was written. */
export type TicketIndex = ReadonlyMap<string, Pick<Schemas['ListedTicket'], 'title' | 'status'>>;

// The whole of a piece of text between spaces: nothing in front of the key or after it.
const BARE_KEY = /(?<!\S)[A-Z][A-Z0-9]*-\d+(?!\S)/g;
const TICKET_PATH = /^\/tickets\/([a-z][a-z0-9]*-\d+)\/?$/i;
// Agents reach the server as 127.0.0.1, and the user opens it as localhost.
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

// Text in these is left alone: code is literal, and a link can't hold another link.
const PLAIN_TEXT = 'a, code, pre, kbd, samp';
// Text in these runs on from the text around it. Any other element separates, as a space does.
const INLINE = new Set(
  ['A', 'ABBR', 'B', 'CODE', 'DEL', 'EM', 'I', 'INS', 'KBD', 'MARK', 'S', 'SAMP'].concat([
    'SMALL',
    'SPAN',
    'STRONG',
    'SUB',
    'SUP',
    'U',
  ]),
);

/** Turns links to tickets and bare ticket keys in rendered Markdown into badges. */
export function addTicketBadges(root: DocumentFragment, tickets: TicketIndex): void {
  if (!tickets.size) return;
  replaceKeys(root, tickets);
  replaceLinks(root, tickets);
}

function replaceLinks(root: DocumentFragment, tickets: TicketIndex): void {
  for (const link of root.querySelectorAll('a[href]')) {
    // Not one around an image, which the badge would drop.
    if (link.closest('code, pre') || link.querySelector('img')) continue;
    const key = linkedKey(link.getAttribute('href') ?? '');
    const badge = key && createBadge(root.ownerDocument, key, tickets);
    if (badge) link.replaceWith(badge);
  }
}

/** The key of the ticket the address opens on this server, if it does. */
function linkedKey(address: string): string | undefined {
  const url = URL.parse(address, location.origin);
  if (!url || !isThisServer(url)) return undefined;

  return TICKET_PATH.exec(url.pathname)?.[1]?.toUpperCase();
}

function isThisServer(url: URL): boolean {
  if (url.origin === location.origin) return true;

  return (
    url.protocol === location.protocol &&
    url.port === location.port &&
    LOOPBACK_HOSTS.has(url.hostname) &&
    LOOPBACK_HOSTS.has(location.hostname)
  );
}

function replaceKeys(root: DocumentFragment, tickets: TicketIndex): void {
  // Collected first, as replacing changes what there is to walk.
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);

  // Backwards, so that the text after a key is still as written when it is looked at.
  for (const text of texts.reverse()) {
    if (text.parentElement?.closest(PLAIN_TEXT)) continue;
    replaceKeysIn(text, tickets);
  }
}

function replaceKeysIn(text: Text, tickets: TicketIndex): void {
  const matches = [...text.data.matchAll(BARE_KEY)];

  // From the end, so that the positions of the earlier matches stay right.
  for (const match of matches.reverse()) {
    const [key] = match;
    const end = match.index + key.length;
    // At the edge of a text node, the neighbouring element may continue the word.
    if (match.index === 0 && !isSpaceBeside(text, 'previousSibling')) continue;
    if (end === text.data.length && !isSpaceBeside(text, 'nextSibling')) continue;

    const badge = createBadge(text.ownerDocument, key, tickets);
    if (!badge) continue;
    const found = text.splitText(match.index);
    found.splitText(key.length);
    found.replaceWith(badge);
  }
}

/** Whether what comes before or after the node, on the same line, starts with a space or nothing. */
function isSpaceBeside(node: Node, side: 'previousSibling' | 'nextSibling'): boolean {
  let sibling = node[side];
  while (sibling) {
    if (sibling instanceof Element && !INLINE.has(sibling.tagName)) return true;
    const content = sibling.textContent ?? '';
    const nearest = content.at(side === 'previousSibling' ? -1 : 0);
    if (nearest !== undefined) return /\s/.test(nearest);
    sibling = sibling[side];
  }
  const parent = node.parentElement;
  // Also past the end of bold text and the like.
  return parent && INLINE.has(parent.tagName) ? isSpaceBeside(parent, side) : true;
}

function createBadge(document: Document, key: string, tickets: TicketIndex) {
  const ticket = tickets.get(key);
  if (!ticket) return undefined;

  const span = (className: string, ...content: (Node | string)[]) => {
    const element = document.createElement('span');
    element.className = className;
    element.append(...content);
    return element;
  };
  // Text only, never HTML: agents write the titles.
  const badge = document.createElement('a');
  badge.href = `/tickets/${key}`;
  badge.title = `${key}: ${ticket.title}`;
  // Capped also inside a table cell, which would otherwise widen to fit the whole title.
  badge.className =
    'inline-flex max-w-[min(100%,28rem)] items-center gap-1.5 rounded-md border bg-card px-1.5 ' +
    'align-bottom text-xs leading-5 font-normal not-italic whitespace-nowrap text-foreground no-underline ' +
    'hover:border-primary hover:text-foreground';
  badge.append(
    span(
      'inline-flex shrink-0 items-center gap-1 text-muted-foreground',
      span(`size-2 rounded-full ${STATUS_DOTS[ticket.status]}`),
      ticket.status,
    ),
    ' ',
    span('shrink-0 font-medium text-primary', key),
    ' ',
    span('min-w-0 truncate', ticket.title),
  );
  return badge;
}
