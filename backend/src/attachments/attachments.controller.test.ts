import sharp from 'sharp';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ALL_PROJECTS, logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { ProjectsService } from '../projects/projects.service.js';
import { TicketViewsService } from '../ticket-views/ticket-views.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import type { AttachmentDto } from './attachments.dto.js';
import { DEFAULT_UPLOAD_LIMITS } from './uploadLimits.dto.js';

const PATH = '/api/tickets/BIL-1/attachments';
const PNG = Buffer.from('\x89PNG\r\n\x1a\nrest', 'latin1');
const OLD = '2025-03-01T10:00:00.000Z';

let test: TestApp;

afterEach(async () => {
  await test.close();
});

async function start(allowImport = false) {
  test = await startTestApp({ allowImport });
  test.app.get(ProjectsService).create(test.user, { name: 'Billing', keyPrefix: 'BIL' });
  test.app.get(TicketsService).create(test.user, { project: 'BIL', title: 'First' });
}

function tokenHeader(role: 'orchestrator' | 'worker') {
  const tokens = test.app.get(TokensService);

  return `Bearer ${tokens.create(test.user, { name: `${role} agent`, role, projectAccess: ALL_PROJECTS }).secret}`;
}

const http = () => request(test.app.getHttpServer());

function upload(authorization: string, data: Buffer, name: string, query = '') {
  return http()
    .post(`${PATH}${query}`)
    .set('Authorization', authorization)
    .attach('file', data, name);
}

const idOf = (response: { body: unknown }) => (response.body as AttachmentDto).id;

const history = () => test.app.get(TicketViewsService).get(test.user, 'BIL-1', { history: true });

describe('attachments', () => {
  beforeEach(async () => {
    await start();
  });

  it('are added and read by a worker, and listed on the ticket', async () => {
    const worker = tokenHeader('worker');

    const added = await upload(worker, PNG, 'Bildschirm ü.png').expect(201);

    expect(added.body).toMatchObject({
      fileName: 'Bildschirm ü.png',
      contentType: 'image/png',
      size: PNG.length,
      author: { role: 'worker' },
    });
    const id = idOf(added);
    const listed = await http().get(PATH).set('Authorization', worker).expect(200);
    expect(listed.body).toEqual([added.body]);
    const file = await http().get(`${PATH}/${id}`).set('Authorization', worker).expect(200);
    expect(file.body).toEqual(PNG);
    expect(history()).toMatchObject({
      attachments: [{ id }],
      history: [{ field: 'created' }, { field: 'attachment', newValue: 'Bildschirm ü.png' }],
    });
  });

  it('are used by the web page with its session', async () => {
    const page = await logInToApp(test.app);

    const added = await page.post(PATH).attach('file', PNG, 'a.png').expect(201);
    const id = idOf(added);
    await page.get(`${PATH}/${id}`).expect(200);
    await page.delete(`${PATH}/${id}`).expect(204);

    await page.get(`${PATH}/${id}`).expect(404);
    expect(history().history?.at(-1)).toMatchObject({ oldValue: 'a.png', newValue: null });
  });

  it('are deleted by the orchestrator, not by a worker', async () => {
    const worker = tokenHeader('worker');
    const added = await upload(worker, PNG, 'a.png').expect(201);
    const file = `${PATH}/${idOf(added)}`;

    await http().delete(file).set('Authorization', worker).expect(403);
    await http().delete(file).set('Authorization', tokenHeader('orchestrator')).expect(204);
  });

  it('need a session or a valid token', async () => {
    await http().get(PATH).expect(401);
    await upload('Bearer wrong', PNG, 'a.png').expect(401);
    expect(history().attachments).toEqual([]);
  });

  it('are refused from another origin', async () => {
    await upload(tokenHeader('worker'), PNG, 'a.png')
      .set('Origin', 'https://evil.example')
      .expect(403);
  });

  it('show only raster images in the browser, told by their content', async () => {
    const worker = tokenHeader('worker');
    const cases = [
      { name: 'photo.html', data: PNG, type: 'image/png', disposition: /^inline/ },
      {
        name: 'fake.png',
        data: Buffer.from('<script>alert(1)</script>'),
        type: 'application/octet-stream',
        disposition: /^attachment/,
      },
      {
        name: "it's.svg",
        data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
        type: 'application/octet-stream',
        disposition: /^attachment; filename\*=UTF-8''it%27s\.svg$/,
      },
    ];

    for (const { name, data, type, disposition } of cases) {
      const added = await upload(worker, data, name).expect(201);
      const response = await http()
        .get(`${PATH}/${idOf(added)}`)
        .set('Authorization', worker)
        .expect(200);

      expect(response.headers).toMatchObject({
        'content-type': type,
        'content-disposition': expect.stringMatching(disposition) as string,
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
      });
    }
  });

  it('can be at most 10 MB, while other requests keep the small limit', async () => {
    const worker = tokenHeader('worker');
    const { maxFileBytes } = DEFAULT_UPLOAD_LIMITS;

    await upload(worker, Buffer.alloc(maxFileBytes), 'full.bin').expect(201);
    const refused = await upload(worker, Buffer.alloc(maxFileBytes + 1), 'over.bin');
    expect(refused.status).toBe(413);
    expect(refused.body).toMatchObject({
      message: expect.stringContaining('largest file size of BIL, 10 MB') as string,
    });

    const page = await logInToApp(test.app);
    await page
      .post('/api/tickets/BIL-1/comments')
      .send({ body: 'x'.repeat(200_000) })
      .expect(413);
  });

  it('refuse a request without a file', async () => {
    await http().post(PATH).set('Authorization', tokenHeader('worker')).send({}).expect(400);
  });

  it('are only found through their own ticket', async () => {
    const worker = tokenHeader('worker');
    test.app.get(TicketsService).create(test.user, { project: 'BIL', title: 'Second' });
    const added = await upload(worker, PNG, 'a.png').expect(201);

    await http()
      .get(`/api/tickets/BIL-2/attachments/${idOf(added)}`)
      .set('Authorization', worker)
      .expect(404);
  });

  it('can be read but not changed on a trashed ticket', async () => {
    const orchestrator = tokenHeader('orchestrator');
    const added = await upload(orchestrator, PNG, 'a.png').expect(201);
    const file = `${PATH}/${idOf(added)}`;
    test.app.get(TicketsService).trash(test.user, 'BIL-1');

    await http().get(file).set('Authorization', orchestrator).expect(200);
    await upload(orchestrator, PNG, 'b.png').expect(409);
    await http().delete(file).set('Authorization', orchestrator).expect(409);
  });

  it('take no old date while importing is off', async () => {
    await upload(tokenHeader('orchestrator'), PNG, 'a.png', `?createdAt=${OLD}`).expect(403);
  });

  it('do not let a token into the rest of the API', async () => {
    await http().get('/api/tickets/BIL-1').set('Authorization', tokenHeader('worker')).expect(401);
  });
});

describe('importing attachments', () => {
  beforeEach(async () => {
    await start(true);
  });

  it('keeps the old date and author', async () => {
    const query = `?createdAt=2025-03-01T11:00:00%2B01:00&author=Alex`;

    const added = await upload(tokenHeader('orchestrator'), PNG, 'a.png', query).expect(201);

    expect(added.body).toMatchObject({
      createdAt: OLD,
      author: { role: 'orchestrator', name: 'Alex' },
    });
    expect(history().history?.at(-1)).toMatchObject({ field: 'attachment', createdAt: OLD });
  });

  it.each([
    ['a worker', 'worker', `?createdAt=${OLD}`, 403],
    ['an author without a date', 'orchestrator', '?author=Alex', 400],
    ['a date without a zone', 'orchestrator', '?createdAt=2025-03-01T10:00:00', 400],
    ['an unknown parameter', 'orchestrator', '?created=x', 400],
  ] as const)('refuses %s', async (_case, role, query, status) => {
    await upload(tokenHeader(role), PNG, 'a.png', query).expect(status);

    expect(history().attachments).toEqual([]);
  });
});

describe('uploaded images', () => {
  beforeEach(async () => {
    await start();
  });

  it('are compressed unless the upload says not to', async () => {
    const worker = tokenHeader('worker');
    const png = await sharp({ create: { width: 50, height: 50, channels: 3, background: 'red' } })
      .png({ compressionLevel: 0 })
      .toBuffer();

    const compressed = await upload(worker, png, 'a.png').expect(201);
    const exact = await upload(worker, png, 'a.png', '?optimize=false').expect(201);

    expect((compressed.body as AttachmentDto).size).toBeLessThan(png.length);
    expect((exact.body as AttachmentDto).size).toBe(png.length);
  });
});
