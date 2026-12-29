import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectsService } from '../projects/projects.service.js';
import { ALL_PROJECTS, logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import { AttachmentsService } from './attachments.service.js';
import {
  DEFAULT_UPLOAD_LIMITS,
  LARGEST_MAX_FILE_BYTES,
  type ProjectUploadLimitsDto,
  type UploadLimitsDto,
} from './uploadLimits.dto.js';
import { UploadLimitsService } from './uploadLimits.service.js';

const LIMITS = '/api/projects/BIL/upload-limits';
const FILE = Buffer.from('0123456789');

let test: TestApp;

afterEach(async () => {
  vi.useRealTimers();
  await test.close();
});

async function start(limits: Partial<UploadLimitsDto> = {}, allowImport = false) {
  test = await startTestApp({ allowImport });
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  test.app.get(TicketsService).create(test.user, { project: 'BIL', title: 'First' });
  test.app.get(TicketsService).create(test.user, { project: 'BIL', title: 'Second' });
  setLimits(limits);
}

function setLimits(limits: Partial<UploadLimitsDto>) {
  const service = test.app.get(UploadLimitsService);
  service.set(test.user, 'BIL', { ...DEFAULT_UPLOAD_LIMITS, ...limits });
}

const add = (ticket = 'BIL-1', data = FILE, createdAt?: string) =>
  test.app
    .get(AttachmentsService)
    .add(test.orchestrator, ticket, { fileName: 'a.log', data, ...(createdAt && { createdAt }) });

const usage = () => test.app.get(UploadLimitsService).get(test.user, 'BIL').usage;

describe('upload limits of a project', () => {
  it('start at the defaults and are changed by the user in the web page', async () => {
    await start();
    const page = await logInToApp(test.app);
    const changed = { ...DEFAULT_UPLOAD_LIMITS, uploadsPerWindow: 7 };

    const before = await page.get(LIMITS).expect(200);
    await page.put(LIMITS).send(changed).expect(200);
    const after = await page.get(LIMITS).expect(200);

    expect((before.body as ProjectUploadLimitsDto).limits).toEqual(DEFAULT_UPLOAD_LIMITS);
    expect(after.body).toMatchObject({ limits: changed, defaults: DEFAULT_UPLOAD_LIMITS });
  });

  it.each(['orchestrator', 'worker'] as const)('are out of reach of an %s', async (role) => {
    await start();
    const tokens = test.app.get(TokensService);
    const { secret } = tokens.create(test.user, { name: 'a', role, projectAccess: ALL_PROJECTS });

    await request(test.app.getHttpServer())
      .put(LIMITS)
      .set('Authorization', `Bearer ${secret}`)
      .send(DEFAULT_UPLOAD_LIMITS)
      .expect(401);
    const service = test.app.get(UploadLimitsService);
    expect(() => service.set(test[role], 'BIL', DEFAULT_UPLOAD_LIMITS)).toThrow('Only the user');
  });

  it.each([
    ['nothing', { uploadsPerWindow: 0 }],
    ['a fraction', { maxFilesPerTicket: 1.5 }],
    ['a file size over the maximum', { maxFileBytes: LARGEST_MAX_FILE_BYTES + 1 }],
  ])('refuse %s', async (_case, limits) => {
    await start();

    expect(() => {
      setLimits(limits);
    }).toThrow();
  });

  it('can raise the largest file size', async () => {
    await start({ maxFileBytes: 11 * 1024 * 1024 });

    await expect(add('BIL-1', Buffer.alloc(11 * 1024 * 1024))).resolves.toBeDefined();
  });
});

describe('an upload over a limit', () => {
  it('is refused for its size', async () => {
    await start({ maxFileBytes: FILE.length - 1 });

    await expect(add()).rejects.toThrow('largest file size of BIL');
  });

  it('is refused after too many in 10 minutes, deleted files included', async () => {
    await start({ uploadsPerWindow: 2 });
    const { id } = await add('BIL-1');
    await add('BIL-2');
    test.app.get(AttachmentsService).remove(test.user, 'BIL-1', id);

    await expect(add()).rejects.toThrow('at most 2 uploads per 10 minutes');

    vi.useFakeTimers({ now: Date.now() + 11 * 60_000, toFake: ['Date'] });
    await expect(add()).resolves.toBeDefined();
  });

  it('is refused on a full ticket, but not on another one', async () => {
    await start({ maxFilesPerTicket: 1 });
    await add('BIL-1');

    await expect(add('BIL-1')).rejects.toThrow('BIL-1 is at the limit of files per ticket, 1');
    await expect(add('BIL-2')).resolves.toBeDefined();
  });

  it('is refused when the project has no room for it', async () => {
    await start({ maxStorageBytes: 2 * FILE.length });
    await add('BIL-1');
    await add('BIL-2');

    await expect(add()).rejects.toThrow('total storage of BIL');
    expect(usage()).toEqual({ storageBytes: 2 * FILE.length, recentUploads: 2 });
  });

  it.each([
    ['the files per ticket', { maxFilesPerTicket: 1 }],
    ['the storage', { maxStorageBytes: FILE.length }],
    ['the uploads in 10 minutes', { uploadsPerWindow: 1 }],
  ])('can not slip past %s beside another one', async (_case, limits) => {
    await start(limits);

    const results = await Promise.allSettled([add(), add()]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  it('leaves what is already over a lowered limit', async () => {
    await start();
    await add();
    await add();

    setLimits({ maxFilesPerTicket: 1, maxStorageBytes: 1 });

    expect(test.app.get(AttachmentsService).list(test.user, 'BIL-1')).toHaveLength(2);
  });
});

describe('an imported file', () => {
  const OLD = '2025-03-01T10:00:00.000Z';

  it('is not held up by the upload rate, and does not count towards it', async () => {
    await start({ uploadsPerWindow: 1 }, true);
    await add('BIL-1', FILE, OLD);

    await expect(add()).resolves.toBeDefined();
    await expect(add('BIL-1', FILE, OLD)).resolves.toBeDefined();
    expect(usage().recentUploads).toBe(1);
  });

  it('keeps to the other limits', async () => {
    await start({ maxFilesPerTicket: 1 }, true);
    await add('BIL-1', FILE, OLD);

    await expect(add('BIL-1', FILE, OLD)).rejects.toThrow('files per ticket');
  });
});
