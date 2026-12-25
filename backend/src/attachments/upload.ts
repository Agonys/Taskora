import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { MAX_ATTACHMENT_BYTES, TOO_LARGE_MESSAGE } from './attachments.dto.js';

/** What is used of the file that multer read. */
export interface UploadedFileDto {
  originalname: string;
  buffer: Buffer;
}

/**
 * Reads one multipart file into memory. It runs after the login check, and only on the route that
 * uses it, so no other request may be this large.
 */
export const FileUpload = FileInterceptor('file', {
  limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1, fields: 0 },
  // Otherwise a name outside ASCII arrives garbled.
  defParamCharset: 'utf8',
});

/** Says the limit, which multer's own message leaves out. */
@Catch(PayloadTooLargeException)
export class TooLargeFilter implements ExceptionFilter {
  catch(_error: PayloadTooLargeException, host: ArgumentsHost): void {
    const statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, message: TOO_LARGE_MESSAGE });
  }
}
