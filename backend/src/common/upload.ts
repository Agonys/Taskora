import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';

/** What is used of the file that multer read. */
export interface UploadedFileDto {
  originalname: string;
  buffer: Buffer;
}

/** Sent with every uploaded file. Uploads are untrusted: a browser must neither guess nor run them. */
export const UNTRUSTED_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
} as const;

/**
 * Reads one multipart file into memory. It runs after the login check, and only on the route that
 * uses it, so no other request may be this large.
 */
export function fileUpload(maxBytes: number) {
  return FileInterceptor('file', {
    limits: { fileSize: maxBytes, files: 1, fields: 0 },
    // Otherwise a name outside ASCII arrives garbled.
    defParamCharset: 'utf8',
  });
}

/** Says the limit, which multer's own message leaves out. */
export function tooLargeFilter(message: string): ExceptionFilter {
  @Catch(PayloadTooLargeException)
  class TooLargeFilter implements ExceptionFilter {
    catch(_error: PayloadTooLargeException, host: ArgumentsHost): void {
      const statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
      host.switchToHttp().getResponse<Response>().status(statusCode).json({ statusCode, message });
    }
  }

  return new TooLargeFilter();
}
