import sharp from 'sharp';
import { DomainError } from '../common/errors.js';
import { isVisibleOnDark } from '../common/contrast.js';

// Plenty for a mark shown at 20 pixels, on a dense screen too.
const SIDE = 128;
const MOST_PIXELS = 4096 * 4096;
const FORMATS = new Set<string>(['png', 'webp', 'svg']);
// Fainter pixels don't count as part of the picture.
const LEAST_ALPHA = 32;

export interface IconImage {
  png: Buffer;
  tinted: boolean;
}

/**
 * Draws the upload again as a small PNG. Nothing of the file itself is kept or served, so an SVG's
 * scripts and links never reach a browser; the renderer runs no scripts and fetches nothing.
 */
export async function toIconImage(data: Buffer): Promise<IconImage> {
  const png = await draw(data);
  const pixels = await sharp(png).raw().toBuffer();
  let isEmpty = true;
  for (let start = 0; start < pixels.length; start += 4) {
    const [red = 0, green = 0, blue = 0, alpha = 0] = pixels.subarray(start, start + 4);
    if (alpha < LEAST_ALPHA) continue;
    if (isVisibleOnDark(red, green, blue)) return { png, tinted: false };
    isEmpty = false;
  }
  if (isEmpty) throw new DomainError('invalid', 'The image is empty.');

  // Such as the usual black icon, which would not be seen.
  return { png, tinted: true };
}

async function draw(data: Buffer): Promise<Buffer> {
  try {
    const options = { limitInputPixels: MOST_PIXELS };
    const { format, width, height } = await sharp(data, options).metadata();
    if (!FORMATS.has(format)) throw new Error(`Not an accepted format: ${format}`);
    // An SVG is drawn at the size needed, or a small one would be enlarged and blurred.
    const density = Math.min(100_000, Math.max(1, (72 * SIDE) / Math.max(width, height)));

    return await sharp(data, { ...options, ...(format === 'svg' && { density }) })
      .autoOrient()
      .toColourspace('srgb')
      .ensureAlpha()
      .resize(SIDE, SIDE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
  } catch {
    throw new DomainError('invalid', "That image couldn't be read. Send an SVG, PNG or WebP.");
  }
}
