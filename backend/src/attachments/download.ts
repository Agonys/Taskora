import { StreamableFile } from '@nestjs/common';
import type { AttachmentFileDto } from './attachments.dto.js';
import { isImage } from './contentType.js';

/** Sent with every file. Uploads are untrusted, so a browser must neither guess nor run them. */
export const DOWNLOAD_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
} as const;

/** Images are shown in the browser; everything else is saved. */
export function toDownload({ fileName, contentType, data }: AttachmentFileDto): StreamableFile {
  const kind = isImage(contentType) ? 'inline' : 'attachment';
  // RFC 5987 also wants these encoded, which `encodeURIComponent` leaves as they are.
  const name = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return new StreamableFile(data, {
    type: contentType,
    disposition: `${kind}; filename*=UTF-8''${name}`,
    length: data.length,
  });
}
