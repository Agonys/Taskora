<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Download from '@lucide/svelte/icons/download';
  import Paperclip from '@lucide/svelte/icons/paperclip';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { Button } from '#lib/shared/components/ui/button/index.js';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import { formatSize } from '#lib/shared/format.ts';
  import { attachmentUrl } from './ticketApi.ts';

  type Props = {
    ticketKey: string;
    attachments: Schemas['Attachment'][];
    /** The attachment shown. The gallery is closed while no attachment has this id. */
    shownId: number | undefined;
  };

  let { ticketKey, attachments, shownId = $bindable() }: Props = $props();

  // By id, so that the same file stays shown when others are added or deleted meanwhile.
  const index = $derived(attachments.findIndex((attachment) => attachment.id === shownId));
  const shown = $derived(attachments[index]);

  /** Moves to the previous (-1) or next (1) file, going round at the ends. */
  function step(offset: -1 | 1) {
    shownId = attachments[(index + offset + attachments.length) % attachments.length]?.id;
  }

  function keydown(event: KeyboardEvent) {
    // With a modifier the arrows mean something else, such as going back a page.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  }
</script>

<Dialog.Root
  bind:open={
    () => shown !== undefined,
    (open) => {
      if (!open) shownId = undefined;
    }
  }
>
  <Dialog.Content
    class="flex h-[92dvh] max-w-[calc(100%_-_1rem)] flex-col gap-3 p-3 sm:max-w-[min(80rem,calc(100%_-_2rem))]"
    onkeydown={keydown}
  >
    {#if shown}
      {const url = $derived(attachmentUrl(ticketKey, shown.id))}

      <div class="flex items-center gap-2 pr-9">
        <div class="min-w-0 flex-1">
          <Dialog.Title class="truncate leading-normal" title={shown.fileName}>
            {shown.fileName}
          </Dialog.Title>
          <Dialog.Description class="text-xs" aria-live="polite">
            {index + 1} of {attachments.length} · {formatSize(shown.size)}
          </Dialog.Description>
        </div>
        <Button size="sm" variant="outline" href={url} rel="external" download={shown.fileName}>
          <Download aria-hidden="true" /> Download
        </Button>
      </div>

      <div class="relative min-h-0 flex-1 rounded-lg bg-background">
        <!-- The server sends anything but an image as a download, so only images are shown. -->
        {#if shown.contentType.startsWith('image/')}
          <!-- A new element per file, so that the last picture isn't shown under the new name. -->
          {#key url}
            <img
              src={url}
              alt={shown.fileName}
              class="absolute inset-0 size-full object-scale-down"
            />
          {/key}
        {:else}
          <div class="flex size-full flex-col items-center justify-center gap-2 px-12 text-center">
            <Paperclip class="size-10 text-muted-foreground" aria-hidden="true" />
            <p class="max-w-full font-medium break-all">{shown.fileName}</p>
            <p class="text-muted-foreground">
              {formatSize(shown.size)} · No preview for this kind of file.
            </p>
          </div>
        {/if}

        {#if attachments.length > 1}
          <Button
            variant="secondary"
            size="icon-lg"
            class="absolute inset-y-0 left-2 my-auto"
            aria-label="Previous attachment"
            onclick={() => {
              step(-1);
            }}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="icon-lg"
            class="absolute inset-y-0 right-2 my-auto"
            aria-label="Next attachment"
            onclick={() => {
              step(1);
            }}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        {/if}
      </div>
    {/if}
  </Dialog.Content>
</Dialog.Root>
