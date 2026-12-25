import type { AuthorDto } from '../common/actor.js';

/** Kept small, because the database is backed up daily. */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const TOO_LARGE_MESSAGE = 'A file can be at most 10 MB.';

export interface CreateAttachmentDto {
  fileName: string;
  data: Buffer;
  /** Compresses a JPEG, PNG or WebP image before it is stored. Defaults to `true`. */
  optimize?: boolean;
  /** For a file from another tracker, ISO 8601 with a time zone. */
  createdAt?: string;
  /** Who added it there. The caller's name when left out. */
  author?: string;
}

/** What an upload can say besides the file. */
export type UploadOptions = Pick<CreateAttachmentDto, 'optimize' | 'createdAt' | 'author'>;

export interface AttachmentDto {
  id: number;
  fileName: string;
  /** An image type that is safe to show, otherwise `application/octet-stream`. */
  contentType: string;
  /** In bytes, as stored. */
  size: number;
  author: AuthorDto;
  createdAt: string;
}

export interface AttachmentFileDto {
  fileName: string;
  contentType: string;
  data: Buffer;
}
