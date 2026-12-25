// The raster images a browser can show without running anything. HTML and SVG stay off this list.
// Each is told by its first bytes, written here in hex.
const IMAGE_SIGNATURES = [
  { contentType: 'image/png', pattern: /^89504e470d0a1a0a/ },
  { contentType: 'image/jpeg', pattern: /^ffd8ff/ },
  { contentType: 'image/gif', pattern: /^47494638(37|39)61/ },
  // `RIFF`, four bytes of length, `WEBP`.
  { contentType: 'image/webp', pattern: /^52494646.{8}57454250/ },
];

const ANY_FILE = 'application/octet-stream';

/** Told by the content, because the file's name and the sender's claim can't be trusted. */
export function detectContentType(data: Buffer): string {
  const start = data.subarray(0, 12).toString('hex');

  return IMAGE_SIGNATURES.find(({ pattern }) => pattern.test(start))?.contentType ?? ANY_FILE;
}

export function isImage(contentType: string): boolean {
  return IMAGE_SIGNATURES.some((signature) => signature.contentType === contentType);
}
