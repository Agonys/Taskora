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

  // At quality 80 this icon turns red. An image with more shades still can lose a colour at 100.
  it('keeps the colour of a small icon in a PNG with many colours', async () => {
    const [width, height, size] = [800, 500, 5];
    const amber = [245, 158, 11];
    const pixels = Buffer.alloc(width * height * 3);
    const colours = new Set<string>();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const isRed = x > 500 && y > 300;
        let colour = isRed
          ? [200 + Math.floor((x - 500) / 8), 30 + (y % 30), 30]
          : [12 + (x % 12), 12 + (y % 12), 16 + ((x + y) % 8)];
        if (x >= 40 && x < 40 + size && y >= 40 && y < 40 + size) colour = amber;
        pixels.set(colour, (y * width + x) * 3);
        colours.add(colour.join());
      }
    }
    const original = await sharp(pixels, { raw: { width, height, channels: 3 } })
      .png({ compressionLevel: 0 })
      .toBuffer();

    const result = await optimizer.optimize(original);

    expect(colours.size).toBeGreaterThan(256);
    expect(result.length).toBeLessThan(original.length);
    const written = await sharp(result).removeAlpha().raw().toBuffer();
    const middle = (42 * width + 42) * 3;
    for (const [channel, value] of amber.entries()) {
      expect(Math.abs(written.readUInt8(middle + channel) - value)).toBeLessThan(8);
    }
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
