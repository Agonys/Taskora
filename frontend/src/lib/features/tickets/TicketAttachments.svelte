<script lang="ts">
  import Paperclip from '@lucide/svelte/icons/paperclip';
  import Trash from '@lucide/svelte/icons/trash-2';
  import { attempt } from '#lib/shared/api/errors.ts';
  import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import * as AlertDialog from '#lib/shared/components/ui/alert-dialog/index.js';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import { Checkbox } from '#lib/shared/components/ui/checkbox/index.js';
  import LimitNotice from '#lib/shared/components/LimitNotice.svelte';
  import { formatDateTime, formatSize } from '#lib/shared/format.ts';
  import { limitState } from '#lib/shared/limitState.ts';
  import AttachmentGallery from './AttachmentGallery.svelte';
  import { uploadFile } from './attachmentUpload.ts';
  import { attachmentUrl, deleteAttachment, loadUploadLimits } from './ticketApi.ts';
  import type { LoadedTicket } from './ticketApi.ts';

  type Props = {
    ticket: LoadedTicket;
    isLocked: boolean;
    onChanged: () => Promise<void>;
    compress: boolean;
  };

  let { ticket, isLocked, onChanged, compress = $bindable() }: Props = $props();

  let uploading = $state(0);
  let toDelete = $state<Schemas['Attachment']>();
  let isDraggingFiles = $state(false);
  let picker = $state<HTMLInputElement>();
  let shownId = $state<number>();
  // While the gallery is open, nothing is pasted or dropped onto the ticket behind it.
  const isViewing = $derived(ticket.attachments.some((attachment) => attachment.id === shownId));

  // A ticket's key starts with its project's.
  const projectKey = $derived(ticket.key.slice(0, ticket.key.lastIndexOf('-')));
  const uploadLimits = createResource(() => loadUploadLimits(projectKey));
  const largestMegabytes = $derived.by(() => {
    const bytes = uploadLimits.data?.limits.maxFileBytes;
    return bytes && Math.round((bytes / 1024 / 1024) * 10) / 10;
  });

  keepFresh(uploadLimits.refresh);

  const fileCount = $derived(ticket.attachments.length);
  const maxFiles = $derived(uploadLimits.data?.limits.maxFilesPerTicket);
  const filesState = $derived(maxFiles ? limitState(fileCount, maxFiles) : 'below');

  async function upload(files: Iterable<File>) {
    const key = ticket.key;
    for (const file of files) {
      uploading += 1;
      await uploadFile(key, file, compress);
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

  // Files can be pasted or dropped anywhere on the open ticket. Pasted text is left alone, and so is
  // what the comment editor has already taken.
  function take(event: Event, data: DataTransfer | null) {
    if (event.defaultPrevented || ticket.deletedAt || !data?.files.length) return;
    event.preventDefault();
    if (isViewing || isLocked) return;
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
    // Refused here rather than ignored, or the browser would leave the page to open the file.
    if (isViewing || isLocked) event.dataTransfer.dropEffect = 'none';
    else isDraggingFiles = true;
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
  <h3 class="font-semibold">
    Attachments
    {#if maxFiles}
      <span class="font-normal text-muted-foreground">({fileCount}/{maxFiles})</span>
    {/if}
  </h3>

  <!-- Not where nothing can be added or deleted anyway. -->
  {#if maxFiles && filesState !== 'below' && !ticket.deletedAt && !isLocked}
    <LimitNotice isFull={filesState === 'full'}>
      {#if filesState === 'full'}
        This ticket is at its limit of files. Delete one to add another.
      {:else}
        This ticket is near its limit of files: room for {maxFiles - fileCount} more.
      {/if}
    </LimitNotice>
  {/if}

  <ul class="space-y-1">
    {#each ticket.attachments as attachment (attachment.id)}
      {const url = $derived(attachmentUrl(ticket.key, attachment.id))}
      {const isImage = $derived(attachment.contentType.startsWith('image/'))}
      <li class="flex items-center gap-2 rounded-md border bg-background px-2 py-1">
        <button
          type="button"
          class="group flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded text-left"
          onclick={() => (shownId = attachment.id)}
        >
          {#if isImage}
            <img src={url} alt="" class="size-12 shrink-0 rounded object-cover" loading="lazy" />
          {:else}
            <Paperclip class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {/if}
          <span class="min-w-0 flex-1">
            <span class="block truncate group-hover:underline">{attachment.fileName}</span>
            <span class="block text-xs text-muted-foreground">
              {formatSize(attachment.size)} · {attachment.author.name} ·
              {formatDateTime(attachment.createdAt)}
            </span>
          </span>
        </button>
        {#if !ticket.deletedAt}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Delete {attachment.fileName}"
            disabled={isLocked}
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
      <Button
        size="sm"
        variant="outline"
        disabled={uploading > 0 || isLocked}
        onclick={() => picker?.click()}
      >
        {uploading > 0 ? 'Uploading…' : 'Add files'}
      </Button>
      <label class="flex items-center gap-2 text-xs {isLocked ? 'opacity-50' : ''}">
        <Checkbox bind:checked={compress} disabled={isLocked} /> Compress images
      </label>
      <span class="text-xs text-muted-foreground">
        {#if isLocked}
          The project is archived.
        {:else}
          Or drop or paste them.{largestMegabytes ? ` Up to ${largestMegabytes} MB each.` : ''}
        {/if}
      </span>
    </div>
  {/if}

  {#if isDraggingFiles && !ticket.deletedAt && !isLocked}
    <!-- Lets the pointer through, so that the drag never enters or leaves it. -->
    <div
      class="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-popover/90 font-semibold text-primary"
    >
      Drop files to attach them
    </div>
  {/if}
</section>

<AttachmentGallery ticketKey={ticket.key} attachments={ticket.attachments} bind:shownId />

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
      <AlertDialog.Action disabled={isLocked} onclick={confirmDelete}>
        Delete file
      </AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
