import { Injectable, Logger } from '@nestjs/common';
import sharp, { type Sharp } from 'sharp';
import { detectContentType } from './contentType.js';

const QUALITY = 80;
// Higher than the others: at 80 a small amber icon in a screenshot came out red.
const PNG_QUALITY = 100;
// Above any screenshot or photo; a file that claims more would take gigabytes to decode.
const MOST_PIXELS = 50_000_000;

/** How each type is written again. Other types are left as they are. */
const ENCODERS: Partial<Record<string, (image: Sharp) => Sharp>> = {
  'image/jpeg': (image) => image.jpeg({ quality: QUALITY, mozjpeg: true }),
  // PNG has no quality of its own: this reduces the colours as far as the quality allows.
  'image/png': (image) => image.png({ quality: PNG_QUALITY, compressionLevel: 9 }),
  'image/webp': (image) => image.webp({ quality: QUALITY }),
};

/** Makes images smaller, keeping their format. */
@Injectable()
export class ImageOptimizerService {
  private readonly logger = new Logger(ImageOptimizerService.name);

  /** The smaller image, or the file as it was if there is none to be had. */
  async optimize(data: Buffer): Promise<Buffer> {
    const encode = ENCODERS[detectContentType(data)];
    if (!encode || isAnimatedPng(data)) return data;

    try {
      const image = sharp(data, { limitInputPixels: MOST_PIXELS });
      const { pages = 1 } = await image.metadata();
      if (pages > 1) return data;

      // The result has no EXIF data, so its orientation is applied to the pixels.
      const result = await encode(image.autoOrient()).toBuffer();

      return result.length < data.length ? result : data;
    } catch (error) {
      this.logger.warn(`An image was stored as uploaded: ${String(error)}`);

      return data;
    }
  }
}

// sharp reads only the first frame of an animated PNG, and doesn't say that there are more. Such a
// file announces them in an `acTL` chunk before its image data.
function isAnimatedPng(data: Buffer): boolean {
  const imageData = data.indexOf('IDAT');

  return data.subarray(0, imageData).includes('acTL');
}
