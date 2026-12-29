import { describe, expect, it } from 'vitest';
import type { Schemas } from '#lib/shared/api/client.ts';
import { filterTickets, shownColumns, type TicketFilter } from './ticketFilter.ts';

function ticket(
  key: string,
  status: Schemas['TicketStatus'],
  labels: string[],
): Schemas['ListedTicket'] {
  return {
    key,
    title: key,
    status,
    labels,
    priority: 'none',
    dueDate: null,
    updatedAt: '2026-01-01T00:00:00.000Z',
    parent: null,
  };
}

const tickets = [
  ticket('TA-1', 'Todo', ['bug']),
  ticket('TA-2', 'In Progress', ['ui', 'docs']),
  ticket('TA-3', 'Done', ['bug', 'ui']),
  ticket('TA-4', 'Todo', []),
];

function keys(filter: Partial<TicketFilter>) {
  return filterTickets(tickets, { statuses: [], labels: [], ...filter }).map((found) => found.key);
}

describe('filterTickets', () => {
  it('keeps every ticket when nothing is ticked', () => {
    expect(keys({})).toEqual(['TA-1', 'TA-2', 'TA-3', 'TA-4']);
  });

  it('keeps tickets with any of the statuses', () => {
    expect(keys({ statuses: ['Todo', 'In Progress'] })).toEqual(['TA-1', 'TA-2', 'TA-4']);
  });

  it('keeps tickets with any of the labels, not all of them', () => {
    expect(keys({ labels: ['bug', 'docs'] })).toEqual(['TA-1', 'TA-2', 'TA-3']);
  });

  it('matches whole label names only', () => {
    expect(keys({ labels: ['bu'] })).toEqual([]);
  });

  it('needs both a ticked status and a ticked label', () => {
    expect(keys({ statuses: ['Todo', 'In Progress'], labels: ['ui', 'bug'] })).toEqual([
      'TA-1',
      'TA-2',
    ]);
  });
});

describe('shownColumns', () => {
  it('shows every column when no status is ticked', () => {
    expect(shownColumns([])).toEqual([
      'Backlog',
      'Todo',
      'In Progress',
      'To Review',
      'Ready to Deploy',
      'Done',
      'Canceled',
    ]);
  });

  it('shows the ticked columns in board order, not in the order ticked', () => {
    expect(shownColumns(['Done', 'Todo'])).toEqual(['Todo', 'Done']);
  });
});
