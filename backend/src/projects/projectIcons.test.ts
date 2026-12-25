import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { logInToApp, startTestApp, type TestApp } from '../testApp.js';
import { MAX_ICON_BYTES, type ProjectDto } from './projects.dto.js';

let test: TestApp;
let web: Awaited<ReturnType<typeof logInToApp>>;

beforeEach(async () => {
  test = await startTestApp();
  web = await logInToApp(test.app);
  await web.post('/api/projects').send({ name: 'Billing', keyPrefix: 'BIL' }).expect(201);
});

afterEach(async () => {
  await test.close();
});

const svg = (content: string, size = 24) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
      `width="${String(size)}" height="${String(size)}" viewBox="0 0 24 24">${content}</svg>`,
  );
const square = (fill: string) => svg(`<rect width="24" height="24" fill="${fill}"/>`);
const raster = (format: 'png' | 'webp' | 'jpeg') =>
  sharp({ create: { width: 300, height: 100, channels: 3, background: '#ff8800' } })
    .toFormat(format)
    .toBuffer();
const upload = (data: Buffer, name = 'icon.svg') =>
  web.put('/api/projects/BIL/icon').attach('file', data, name);

const bodyOf = (response: { body: unknown }) => response.body as ProjectDto;

async function storedImage(): Promise<Buffer> {
  const response = await web.get('/api/projects/BIL/icon').buffer(true).expect(200);

  return response.body as Buffer;
}

/** The color in the middle of the stored image. */
async function middle(): Promise<number[]> {
  const pixels = await sharp(await storedImage())
    .extract({ left: 64, top: 64, width: 1, height: 1 })
    .raw()
    .toBuffer();

  return [...pixels];
}

describe('/api/projects/:key/icon', () => {
  it.each(['png', 'webp'] as const)('takes a %s and serves it as a small PNG', async (format) => {
    const body = bodyOf(await upload(await raster(format)).expect(200));

    expect(body).toMatchObject({ icon: 'image', iconImage: { tinted: false } });
    const { width, height, format: served } = await sharp(await storedImage()).metadata();
    expect({ width, height, served }).toEqual({ width: 128, height: 128, served: 'png' });
  });

  it('serves it so that a browser neither guesses nor runs it', async () => {
    const hostile = svg(
      '<script>alert(1)</script><rect width="24" height="24" fill="red" onload="alert(2)"/>',
    );
    await upload(hostile).expect(200);

    const response = await web.get('/api/projects/BIL/icon').buffer(true).expect(200);

    expect(response.headers).toMatchObject({
      'content-type': 'image/png',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    });
    expect((response.body as Buffer).includes('script')).toBe(false);
  });

  it('loads nothing that an SVG points at', async () => {
    let requests = 0;
    const server = createServer((_request, response) => {
      requests += 1;
      response.end();
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const folder = mkdtempSync(join(tmpdir(), 'taskora-icon-'));
    const file = join(folder, 'red.svg');
    writeFileSync(file, square('red'));
    const remote = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}/a.png`;
    const links = [remote, `file://${file}`, file]
      .map((href) => `<image width="24" height="24" xlink:href="${href}"/>`)
      .join('');

    try {
      await upload(
        svg(
          `<style>@import url("${remote}");</style><use xlink:href="${remote}#a"/>${links}` +
            `<xi:include xmlns:xi="http://www.w3.org/2001/XInclude" href="file://${file}"/>` +
            '<rect width="12" height="12" fill="lime"/>',
        ),
      ).expect(200);

      const { channels } = await sharp(await storedImage()).stats();
      expect(channels[0]?.max).toBe(0);
      expect(requests).toBe(0);
    } finally {
      server.close();
      rmSync(folder, { recursive: true });
    }
  });

  it('keeps the colors of an image that can be seen, and draws a small SVG sharply', async () => {
    const small = svg('<rect width="24" height="24" fill="#ff8800"/>', 8);
    const body = bodyOf(await upload(small).expect(200));

    expect(body).toMatchObject({ iconImage: { tinted: false } });
    expect(await middle()).toEqual([255, 136, 0, 255]);
  });

  it.each(['black', 'currentColor', '#1a1a2e'])(
    'marks an image of only %s to be tinted',
    async (fill) => {
      const body = bodyOf(await upload(square(fill)).expect(200));

      expect(body).toMatchObject({ iconImage: { tinted: true } });
    },
  );

  it('keeps the image while another icon is chosen, and a new upload replaces it', async () => {
    const first = await upload(square('red')).expect(200);
    const chosen = await web.patch('/api/projects/BIL').send({ icon: 'bug' }).expect(200);
    expect(bodyOf(chosen)).toMatchObject({ icon: 'bug', iconImage: bodyOf(first).iconImage });
    await web.patch('/api/projects/BIL').send({ icon: 'image' }).expect(200);

    await upload(square('lime')).expect(200);

    expect(await middle()).toEqual([0, 255, 0, 255]);
  });

  it.each([
    ['a JPEG', () => raster('jpeg')],
    ['text', () => Promise.resolve(Buffer.from('hello'))],
    ['HTML', () => Promise.resolve(Buffer.from('<!doctype html><script>alert(1)</script>'))],
    ['a huge SVG canvas', () => Promise.resolve(svg('', 100_000))],
    ['an empty drawing', () => Promise.resolve(svg(''))],
  ])('refuses %s', async (_case, data) => {
    await upload(await data()).expect(400);
    await web.get('/api/projects/BIL/icon').expect(404);
  });

  it('refuses a large file and a request without one', async () => {
    const large = await upload(Buffer.alloc(MAX_ICON_BYTES + 1)).expect(413);

    expect(large.body).toMatchObject({ message: 'The image is over the limit of 256 KB.' });
    await web.put('/api/projects/BIL/icon').expect(400);
  });

  it('refuses uploads to an archived project and unknown ones, and serves what it has', async () => {
    await upload(square('red')).expect(200);
    await web.patch('/api/projects/BIL').send({ archived: true }).expect(200);

    await upload(square('lime')).expect(409);
    await web.patch('/api/projects/BIL').send({ icon: null }).expect(409);

    expect(await middle()).toEqual([255, 0, 0, 255]);
    await web.put('/api/projects/NOPE/icon').attach('file', square('red'), 'a.svg').expect(404);
  });
});
