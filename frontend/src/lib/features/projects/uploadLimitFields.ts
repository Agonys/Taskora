import type { Schemas } from '#lib/shared/api/client.ts';

const MEGABYTE = 1024 * 1024;

/** The limits as the form shows them: sizes in MB, where the API has bytes. */
export interface LimitFields {
  maxFileMegabytes: number;
  uploadsPerWindow: number;
  maxFilesPerTicket: number;
  maxStorageMegabytes: number;
}

export function toFields(limits: Schemas['UploadLimits']): LimitFields {
  const { maxFileBytes, uploadsPerWindow, maxFilesPerTicket, maxStorageBytes } = limits;

  return {
    maxFileMegabytes: maxFileBytes / MEGABYTE,
    uploadsPerWindow,
    maxFilesPerTicket,
    maxStorageMegabytes: maxStorageBytes / MEGABYTE,
  };
}

export function fromFields(fields: LimitFields): Schemas['UploadLimits'] {
  const { maxFileMegabytes, uploadsPerWindow, maxFilesPerTicket, maxStorageMegabytes } = fields;

  return {
    maxFileBytes: maxFileMegabytes * MEGABYTE,
    uploadsPerWindow,
    maxFilesPerTicket,
    maxStorageBytes: maxStorageMegabytes * MEGABYTE,
  };
}
