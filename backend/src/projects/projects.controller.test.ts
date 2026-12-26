import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';

let test: TestApp;
let web: Awaited<ReturnType<typeof logInToApp>>;

beforeEach(async () => {
  test = await startTestApp();
  web = await logInToApp(test.app);
});

afterEach(async () => {
  await test.close();
});

const billing = { name: 'Billing', keyPrefix: 'BIL' };
const noLook = { color: null, icon: null, iconImage: null };

describe('/api/projects', () => {
  it('creates, renames, archives and lists projects', async () => {
    await web
      .post('/api/projects')
      .send(billing)
      .expect(201, { key: 'BIL', name: 'Billing', archived: false, ...noLook });

    await web.patch('/api/projects/BIL').send({ name: 'Invoices', archived: true }).expect(200);

    await web
      .get('/api/projects')
      .expect(200, [{ key: 'BIL', name: 'Invoices', archived: true, ...noLook }]);
  });

  it('saves a color and an icon, and refuses unknown ones and archived projects', async () => {
    await web.post('/api/projects').send(billing).expect(201);

    await web.patch('/api/projects/BIL').send({ color: 'teal', icon: 'rocket' }).expect(200);
    await web.patch('/api/projects/BIL').send({ color: '#f00' }).expect(400);
    await web.patch('/api/projects/BIL').send({ icon: 'cat' }).expect(400);
    await web.patch('/api/projects/BIL').send({ archived: true }).expect(200);
    await web.patch('/api/projects/BIL').send({ color: null }).expect(409);

    const listed = await web.get('/api/projects').expect(200);
    expect(listed.body).toMatchObject([{ color: 'teal', icon: 'rocket' }]);
  });

  it('refuses to rename an archived project until it is unarchived', async () => {
    await web.post('/api/projects').send(billing).expect(201);
    await web.patch('/api/projects/BIL').send({ archived: true }).expect(200);

    await web.patch('/api/projects/BIL').send({ name: 'Invoices' }).expect(409, {
      statusCode: 409,
      message: "The project BIL is archived, so its name can't be changed. Unarchive it first.",
    });
    await web.patch('/api/projects/BIL').send({ archived: false }).expect(200);
    await web.patch('/api/projects/BIL').send({ name: 'Invoices' }).expect(200);
  });

  it('answers a refusal with its status and reason', async () => {
    await web.post('/api/projects').send(billing).expect(201);

    const taken = await web.post('/api/projects').send(billing).expect(409);
    expect(taken.body).toEqual({
      statusCode: 409,
      message: 'The prefix BIL is taken. Choose another.',
    });
    await web.patch('/api/projects/NOPE').send({ name: 'x' }).expect(404);
    await web.post('/api/projects').send({ name: 'x', keyPrefix: '1' }).expect(400);
  });

  it.each([
    ['a missing field', { name: 'Billing' }],
    ['a wrong type', { name: 5, keyPrefix: 'BIL' }],
    ['an unknown field', { ...billing, userId: 2 }],
  ])('refuses %s', async (_case, body) => {
    await web.post('/api/projects').send(body).expect(400);
    await web.get('/api/projects').expect(200, []);
  });

  it('refuses a body that is not JSON', async () => {
    await web.post('/api/projects').type('json').send('{').expect(400);
  });
});
