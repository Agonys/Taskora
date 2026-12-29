import { toast } from 'svelte-sonner';
import type { Schemas } from '#lib/shared/api/client.ts';
import { errorMessage } from '#lib/shared/api/errors.ts';
import { uploadAttachment } from './ticketApi.ts';

/** The added attachment, or nothing if it was refused, which the user has then been told. */
export async function uploadFile(
  key: string,
  file: File,
  compress: boolean,
): Promise<Schemas['Attachment'] | undefined> {
  try {
    return await uploadAttachment(key, file, compress);
  } catch (error) {
    // Named, because several files may be on their way.
    toast.error(`${file.name}: ${errorMessage(error)}`);
    return undefined;
  }
}

/** Adds a file to the ticket for an editor; nothing if there is nothing to put into the text. */
export type UploadIntoText = (
  file: File,
) => Promise<{ key: string; attachment: Schemas['Attachment'] } | undefined>;
