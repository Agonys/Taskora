import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown.ts';
import { referencedPrefixes } from './referencedPrefixes.ts';
import type { TicketIndex } from './ticketBadges.ts';

const tickets: TicketIndex = new Map([
  ['TA-12', { title: 'Fix login', status: 'Todo' }],
  ['TA-13', { title: '<img src=x onerror=alert(1)>', status: 'In Progress' }],
]);

function render(source: string) {
  const holder = document.createElement('div');
  holder.innerHTML = renderMarkdown(source, tickets);
  return holder;
}

/** Where the badges lead. */
function badges(source: string) {
  return [...render(source).querySelectorAll('a.inline-flex')].map((a) => a.getAttribute('href'));
}

describe('bare keys', () => {
  it.each([
    'TA-12',
    'see TA-12 today',
    'first line\nTA-12\nlast line',
    'one  \nTA-12',
    '- TA-12',
    '# TA-12',
    '> TA-12',
    '| a |\n| - |\n| TA-12 |',
    '**TA-12**',
    'see **TA-12** now',
    'see ~~old TA-12~~',
  ])('become a badge when they stand on their own: %j', (source) => {
    expect(badges(source)).toEqual(['/tickets/TA-12']);
  });

  it.each([
    'abcTA-12',
    'TA-12-foo',
    'feat/TA-12-badges',
    'docs/TA-12',
    'TA-12.md',
    'TA-12,',
    '(TA-12)',
    'ta-12',
    '**TA-12**,',
    'x**TA-12**',
    '**a**TA-12',
    'TA-12`x`',
    'https://example.com/?ticket=TA-12',
    '[about TA-12 here](https://example.com)',
    '`TA-12`',
    '`run TA-12 now`',
    '```\nTA-12\n```',
    '    TA-12',
    '<code>TA-12</code>',
  ])('stay as written otherwise: %j', (source) => {
    expect(badges(source)).toEqual([]);
  });

  it('stay as written when no ticket has them', () => {
    expect(badges('TA-99 and UTF-8')).toEqual([]);
    expect(render('TA-99').textContent.trim()).toBe('TA-99');
  });

  it('are all replaced, with the text between them kept', () => {
    expect(render('TA-12 TA-13 then TA-12').textContent).toContain(' then ');
    expect(badges('TA-12 TA-13 then TA-12')).toEqual([
      '/tickets/TA-12',
      '/tickets/TA-13',
      '/tickets/TA-12',
    ]);
  });
});

describe('links', () => {
  const origin = location.origin;
  const otherName = origin.replace('localhost', '127.0.0.1');

  it.each([
    '[any text](/tickets/TA-12)',
    `${origin}/tickets/TA-12`,
    `<${origin}/tickets/ta-12>`,
    `[x](${otherName}/tickets/TA-12/)`,
  ])('to a ticket become a badge: %j', (source) => {
    expect(badges(source)).toEqual(['/tickets/TA-12']);
  });

  it.each([
    'https://example.com/tickets/TA-12',
    '[file](/api/tickets/TA-12/attachments/1)',
    '[gone](/tickets/TA-99)',
    '`/tickets/TA-12`',
  ])('to anything else stay links or text: %j', (source) => {
    expect(badges(source)).toEqual([]);
  });

  it('keeps opening other links beside the app, and badges in it', () => {
    const rendered = render('[out](https://example.com) TA-12');

    expect(rendered.querySelector('a[target="_blank"]')?.textContent).toBe('out');
    expect(rendered.querySelector('a.inline-flex')?.hasAttribute('target')).toBe(false);
  });
});

it('shows the status, key and title, as text', () => {
  const rendered = render('TA-13');

  expect(rendered.querySelector('a')?.textContent).toBe(
    'In Progress TA-13 <img src=x onerror=alert(1)>',
  );
  expect(rendered.querySelector('img')).toBeNull();
});

it('finds the prefixes to look up', () => {
  expect(referencedPrefixes(['TA-1 and /tickets/bil-2', 'TA-3, TA-4-x, UTF-8'])).toEqual([
    'BIL',
    'TA',
    'UTF',
  ]);
});
