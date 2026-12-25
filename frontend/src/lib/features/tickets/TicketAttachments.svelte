<script lang="ts">
  import Paperclip from '@lucide/svelte/icons/paperclip';
  import Trash from '@lucide/svelte/icons/trash-2';
  import { toast } from 'svelte-sonner';
  import { attempt } from '#lib/shared/api/errors.ts';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import * as AlertDialog from '#lib/shared/components/ui/alert-dialog/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Checkbox } from '#lib/shared/components/ui/checkbox/index.js';
  import { formatDateTime, formatSize } from '#lib/shared/format.ts';
  import { attachmentUrl, deleteAttachment, uploadAttachment } from './ticketApi.ts';
  import type { LoadedTicket } from './ticketApi.ts';

  type Props = { ticket: LoadedTicket; onChanged: () => Promise<void> };

  const { ticket, onChanged }: Props = $props();

  // The server's limit, checked here too so that a large file isn't sent for nothing.
  const MAX_BYTES = 10 * 1024 * 1024;

  let compress = $state(true);
  let uploading = $state(0);
  let toDelete = $state<Schemas['Attachment']>();
  let isDraggingFiles = $state(false);
  let picker = $state<HTMLInputElement>();

  async function upload(files: Iterable<File>) {
    const key = ticket.key;
    for (const file of files) {
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name} is over the limit of 10 MB.`);
        continue;
      }
      uploading += 1;
      await attempt(() => uploadAttachment(key, file, compress));
      await onChanged();
      uploading -= 1;
    }
  }

  function pick() {
    if (!picker?.files) return;
    // A copy, because clearing the field, so the same file can be picked again, empties the list.
    void upload([...picker.files]);
    picker.value = '';
  }

  // Files can be pasted or dropped anywhere on the open ticket. Pasted text is left alone.
  function take(event: Event, data: DataTransfer | null) {
    if (ticket.deletedAt || !data?.files.length) return;
    event.preventDefault();
    void upload([...data.files]);
  }

  function paste(event: ClipboardEvent) {
    take(event, event.clipboardData);
  }

  function drop(event: DragEvent) {
    endDrag();
    take(event, event.dataTransfer);
  }

  function allowDrop(event: DragEvent) {
    if (ticket.deletedAt || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    isDraggingFiles = true;
  }

  function leave(event: DragEvent) {
    // Moving between elements also fires this; only leaving the window has no next element.
    if (!event.relatedTarget) endDrag();
  }

  function endDrag() {
    isDraggingFiles = false;
  }

  async function confirmDelete() {
    const attachment = toDelete;
    toDelete = undefined;
    if (!attachment) return;
    await attempt(() => deleteAttachment(ticket.key, attachment.id));
    await onChanged();
  }
</script>

<svelte:window
  onpaste={paste}
  ondragover={allowDrop}
  ondragleave={leave}
  ondragend={endDrag}
  ondrop={drop}
/>

<section class="relative space-y-2">
  <h3 class="font-semibold">Attachments</h3>

  <ul class="space-y-1">
    {#each ticket.attachments as attachment (attachment.id)}
      {const url = $derived(attachmentUrl(ticket.key, attachment.id))}
      {const isImage = $derived(attachment.contentType.startsWith('image/'))}
      <li class="flex items-center gap-2 rounded-md border bg-background px-2 py-1">
        {#if isImage}
          <img src={url} alt="" class="size-12 shrink-0 rounded object-cover" loading="lazy" />
        {:else}
          <Paperclip class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        {/if}
        <div class="min-w-0 flex-1">
          <!-- An image opens in a new tab; the server sends anything else as a download. -->
          <a
            href={url}
            target="_blank"
            rel="external noopener"
            download={isImage ? undefined : attachment.fileName}
            class="block truncate hover:underline"
          >
            {attachment.fileName}
          </a>
          <p class="text-xs text-muted-foreground">
            {formatSize(attachment.size)} · {attachment.author.name} ·
            {formatDateTime(attachment.createdAt)}
          </p>
        </div>
        {#if !ticket.deletedAt}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Delete {attachment.fileName}"
            onclick={() => (toDelete = attachment)}
          >
            <Trash aria-hidden="true" />
          </Button>
        {/if}
      </li>
    {/each}
  </ul>

  {#if !ticket.deletedAt}
    <div class="flex flex-wrap items-center gap-3">
      <input bind:this={picker} type="file" multiple class="hidden" onchange={pick} />
      <Button size="sm" variant="outline" disabled={uploading > 0} onclick={() => picker?.click()}>
        {uploading > 0 ? 'Uploading…' : 'Add files'}
      </Button>
      <label class="flex items-center gap-2 text-xs">
        <Checkbox bind:checked={compress} /> Compress images
      </label>
      <span class="text-xs text-muted-foreground">Or drop or paste them. Up to 10 MB each.</span>
    </div>
  {/if}

  {#if isDraggingFiles && !ticket.deletedAt}
    <!-- Lets the pointer through, so that the drag never enters or leaves it. -->
    <div
      class="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-popover/90 font-semibold text-primary"
    >
      Drop files to attach them
    </div>
  {/if}
</section>

<AlertDialog.Root
  open={toDelete !== undefined}
  onOpenChange={(open) => {
    if (!open) toDelete = undefined;
  }}
>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title class="break-all">Delete “{toDelete?.fileName}”?</AlertDialog.Title>
      <AlertDialog.Description>
        The file is removed for good. Only a backup still has it.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <AlertDialog.Footer>
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirmDelete}>Delete file</AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
