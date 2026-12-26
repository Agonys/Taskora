import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { startTestApp, type TestApp } from '../testApp.js';
import type { UpdateTicketDto } from './tickets.dto.js';
import { TicketsService } from './tickets.service.js';

let test: TestApp;
let service: TicketsService;

beforeEach(async () => {
  test = await startTestApp();
  service = test.app.get(TicketsService);
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  service.create(test.user, {
    project: 'BIL',
    title: 'Fix totals',
    description: 'First.\n',
    labels: ['api', 'bug'],
  });
});

afterEach(async () => {
  await test.close();
});

const update = (input: UpdateTicketDto) => service.update(test.orchestrator, 'BIL-1', input);

describe('labels', () => {
  it('are added and removed around the others', () => {
    update({ addLabels: [' ui ', 'api'] });

    expect(update({ removeLabels: ['bug ', 'unknown'] }).labels).toEqual(['api', 'ui']);
  });

  it('change nothing when already as asked', () => {
    const before = service.get(test.user, 'BIL-1');

    expect(update({ addLabels: ['api'], removeLabels: ['unknown'] })).toEqual(before);
  });

  it.each([
    [{ labels: [], addLabels: ['ui'] }, 'either labels'],
    [{ labels: ['ui'], removeLabels: ['api'] }, 'either labels'],
    [{ addLabels: ['ui'], removeLabels: [' ui'] }, 'not both'],
  ])('refuse %o', (input, message) => {
    expect(() => update(input)).toThrow(message);
  });
});

describe('appending to the description', () => {
  it('adds paragraphs without a version and keeps those added meanwhile', () => {
    update({ appendDescription: 'Second.' });
    const ticket = update({ appendDescription: '    code' });

    expect(ticket.description).toBe('First.\n\nSecond.\n\n    code');
    expect(ticket.version).toBe(3);
  });

  it('makes a replacement based on the older text fail', () => {
    update({ appendDescription: 'Second.' });

    expect(() => update({ description: 'Mine', version: 1 })).toThrow('current version');
  });

  it('starts an empty description without a blank line', () => {
    update({ description: '', version: 1 });

    expect(update({ appendDescription: 'Only.' }).description).toBe('Only.');
  });

  it('still needs the version for a new title', () => {
    expect(() => update({ title: 'New', appendDescription: 'Second.' })).toThrow('version');
    expect(service.get(test.user, 'BIL-1').description).toBe('First.\n');
  });

  it.each([
    [{ appendDescription: ' ' }, 'appendDescription'],
    [{ appendDescription: 'x', description: 'y', version: 1 }, 'either description'],
  ])('refuses %o', (input, message) => {
    expect(() => update(input)).toThrow(message);
  });

  it('is refused to a worker', () => {
    expect(() => service.update(test.worker, 'BIL-1', { appendDescription: 'x' })).toThrow(
      'Workers',
    );
  });
});
