import sharp, { type Sharp } from 'sharp';
import { describe, expect, it } from 'vitest';
import { ImageOptimizerService } from './imageOptimizer.service.js';

const optimizer = new ImageOptimizerService();

/** Noise, which only lossy compression makes smaller. */
function noise(): Sharp {
  return sharp({
    create: {
      width: 200,
      height: 100,
      channels: 3,
      background: 'black',
      noise: { type: 'gaussian', mean: 128, sigma: 40 },
    },
  });
}

const describeImage = async (data: Buffer) => {
  const { format, width, height, orientation } = await sharp(data).metadata();

  return { format, width, height, orientation };
};

describe('the image optimizer', () => {
  it.each([
    ['jpeg', () => noise().jpeg({ quality: 100 })],
    ['png', () => noise().png({ compressionLevel: 0 })],
    ['webp', () => noise().webp({ lossless: true })],
  ] as const)('makes a %s smaller in the same format', async (format, make) => {
    const original = await make().toBuffer();

    const result = await optimizer.optimize(original);

    expect(result.length).toBeLessThan(original.length);
    expect(await describeImage(result)).toMatchObject({ format, width: 200, height: 100 });
  });

  it('turns a photo upright, as its orientation says', async () => {
    const sideways = noise().jpeg({ quality: 100 }).withMetadata({ orientation: 6 });

    const result = await optimizer.optimize(await sideways.toBuffer());

    expect(await describeImage(result)).toEqual({ format: 'jpeg', width: 100, height: 200 });
  });

  it('keeps an image that would not get smaller', async () => {
    const small = await noise().jpeg({ quality: 30 }).toBuffer();

    expect(await optimizer.optimize(small)).toBe(small);
  });

  it('leaves an animation whole', async () => {
    const frames = await noise().png().toBuffer();
    const animation = await sharp([frames, await noise().png().toBuffer()], {
      join: { animated: true },
    })
      .webp({ lossless: true })
      .toBuffer();

    expect(await optimizer.optimize(animation)).toBe(animation);
  });

  it('leaves an animated PNG, a GIF, a broken image and other files', async () => {
    const png = await noise().png({ compressionLevel: 0 }).toBuffer();
    // The signature and header are the first 33 bytes; the animation chunk goes after them.
    const chunk = Buffer.from('\0\0\0\x08acTL\0\0\0\x02\0\0\0\0\0\0\0\0', 'latin1');
    const animated = Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)]);
    const gif = await noise().gif().toBuffer();
    const broken = png.subarray(0, 100);
    const text = Buffer.from('hello');

    for (const file of [animated, gif, broken, text]) {
      expect(await optimizer.optimize(file)).toBe(file);
    }
  });
});
