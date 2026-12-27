import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ActivityService } from '../activity/activity.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import type { RelationType } from './relations.dto.js';
import { RelationsService } from './relations.service.js';

let test: TestApp;
let service: RelationsService;
let tickets: TicketsService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(RelationsService);
  tickets = test.app.get(TicketsService);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  for (const title of ['one', 'two', 'three']) {
    tickets.create(test.user, { project: 'BIL', title });
  }
});

afterEach(async () => {
  await test.close();
});

const link = (from: number, to: number, type: RelationType, remove = false) => {
  service.link(test.orchestrator, { from: `BIL-${from}`, to: `BIL-${to}`, type, remove });
};

const id = (number: number) => tickets.findRecord(test.user, `BIL-${number}`).id;

const read = (number: number) =>
  service.listForTicket(test.user, id(number)).map(({ kind, key }) => `${kind} ${key}`);

describe('link', () => {
  it('reads from both ends', () => {
    link(1, 2, 'parent');
    link(1, 3, 'blocks');

    expect(read(1)).toEqual(['child BIL-2', 'blocks BIL-3']);
    expect(read(2)).toEqual(['parent BIL-1']);
    expect(read(3)).toEqual(['blocked_by BIL-1']);
  });

  it('stores "related" once, whichever way it is given', () => {
    link(1, 2, 'related');
    link(2, 1, 'related');

    expect(read(1)).toEqual(['related BIL-2']);
    link(2, 1, 'related', true);
    expect(read(1)).toEqual([]);
  });

  it('allows one parent', () => {
    link(1, 3, 'parent');

    expect(() => {
      link(2, 3, 'parent');
    }).toThrow('already has the parent BIL-1');
  });

  it.each(['parent', 'blocks'] as const)('rejects %s cycles', (type) => {
    link(1, 2, type);
    link(2, 3, type);

    expect(() => {
      link(2, 1, type);
    }).toThrow('cycle');
    expect(() => {
      link(3, 1, type);
    }).toThrow('cycle');
  });

  it('keeps cycles apart by type and allows them for "related"', () => {
    link(1, 2, 'blocks');
    link(2, 1, 'parent');
    link(1, 2, 'related');
    link(2, 3, 'related');
    link(3, 1, 'related');

    expect(read(1)).toHaveLength(4);
  });

  it('refuses a ticket linked to itself and an unknown type', () => {
    expect(() => {
      link(1, 1, 'related');
    }).toThrow('itself');
    expect(() => {
      link(1, 2, 'copies' as RelationType);
    }).toThrow('type');
  });

  it('can only remove from a trashed ticket, which is marked', () => {
    link(1, 2, 'parent');
    tickets.trash(test.user, 'BIL-1');

    expect(service.listForTicket(test.user, id(2))).toMatchObject([
      { key: 'BIL-1', trashed: true },
    ]);
    expect(() => {
      link(1, 3, 'blocks');
    }).toThrow('Restore');
    link(1, 2, 'parent', true);
    expect(read(2)).toEqual([]);
  });

  it('records adding and removing on both tickets', () => {
    link(1, 2, 'blocks');
    link(1, 2, 'blocks', true);
    const history = test.app.get(ActivityService);

    expect(history.listForTicket(id(2)).slice(1)).toMatchObject([
      { field: 'relation', oldValue: null, newValue: 'blocked_by BIL-1' },
      { field: 'relation', oldValue: 'blocked_by BIL-1', newValue: null },
    ]);
    expect(history.listForTicket(id(1)).at(-1)?.oldValue).toBe('blocks BIL-2');
  });

  it('says when there is nothing to remove', () => {
    expect(() => {
      link(1, 2, 'blocks', true);
    }).toThrow('no such link');
  });

  it('is refused to a worker', () => {
    expect(() => {
      service.link(test.worker, { from: 'BIL-1', to: 'BIL-2', type: 'blocks' });
    }).toThrow('Workers');
  });
});
