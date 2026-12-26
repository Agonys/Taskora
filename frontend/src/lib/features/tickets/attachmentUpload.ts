import { toast } from 'svelte-sonner';
import type { Schemas } from '#lib/shared/api/client.ts';
import { attempt } from '#lib/shared/api/errors.ts';
import { uploadAttachment } from './ticketApi.ts';

// The server's limit, checked here too so that a large file isn't sent for nothing.
const MAX_BYTES = 10 * 1024 * 1024;

/** The added attachment, or nothing if it was refused, which the user has then been told. */
export async function uploadFile(
  key: string,
  file: File,
  compress: boolean,
): Promise<Schemas['Attachment'] | undefined> {
  if (file.size > MAX_BYTES) {
    toast.error(`${file.name} is over the limit of 10 MB.`);
    return undefined;
  }

  let attachment: Schemas['Attachment'] | undefined;
  await attempt(async () => {
    attachment = await uploadAttachment(key, file, compress);
  });
  return attachment;
}

/** Adds a file to the ticket for an editor; nothing if there is nothing to put into the text. */
export type UploadIntoText = (
  file: File,
) => Promise<{ key: string; attachment: Schemas['Attachment'] } | undefined>;
