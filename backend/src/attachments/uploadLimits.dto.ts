const MB = 1024 * 1024;

/** How long an upload counts against `uploadsPerWindow`. */
export const UPLOAD_WINDOW_MINUTES = 10;

/**
 * The highest largest file size a project can be given. A file is held in memory while it is
 * uploaded and downloaded, and every daily backup holds a copy of it.
 */
export const LARGEST_MAX_FILE_BYTES = 100 * MB;

/** A safety net against accidents, such as an upload loop. Each project can have its own. */
export interface UploadLimitsDto {
  /** Counted on the uploaded file, before an image is compressed. */
  maxFileBytes: number;
  uploadsPerWindow: number;
  maxFilesPerTicket: number;
  /** All files of the project together, as stored. */
  maxStorageBytes: number;
}

export const DEFAULT_UPLOAD_LIMITS: UploadLimitsDto = {
  maxFileBytes: 10 * MB,
  uploadsPerWindow: 50,
  maxFilesPerTicket: 50,
  maxStorageBytes: 1024 * MB,
};

/** The files of one ticket are not here: the ticket lists them. */
export interface UploadUsageDto {
  storageBytes: number;
  /** Uploads within the last `UPLOAD_WINDOW_MINUTES`. */
  recentUploads: number;
}

export interface ProjectUploadLimitsDto {
  limits: UploadLimitsDto;
  usage: UploadUsageDto;
  defaults: UploadLimitsDto;
  largestMaxFileBytes: number;
}

/** For messages: `10 MB`, `1 GB`, `1.5 GB`. */
export function formatBytes(bytes: number): string {
  const [unit, size] = bytes >= 1024 * MB ? ['GB', 1024 * MB] : ['MB', MB];

  return `${String(Math.round((bytes / size) * 10) / 10)} ${unit}`;
}
