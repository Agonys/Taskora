<script lang="ts">
  import { beforeNavigate } from '$app/navigation';
  import { createResource, keepFresh } from '#lib/shared/api/resource.svelte.ts';
  import * as Dialog from '#lib/shared/components/ui/dialog/index.js';
  import { Separator } from '#lib/shared/components/ui/separator/index.js';
  import { loadTicket } from './ticketApi.ts';
  import TicketActivity from './TicketActivity.svelte';
  import TicketAttachments from './TicketAttachments.svelte';
  import TicketProperties from './TicketProperties.svelte';
  import { provideTicketReferences } from './ticketReferences.svelte.ts';
  import TicketRelations from './TicketRelations.svelte';
  import TicketText from './TicketText.svelte';

  type Props = {
    ticketKey: string;
    /** Whether a ticket's project is archived, which locks the ticket. */
    isArchived: (key: string) => boolean;
    onClose: () => void;
  };

  const { ticketKey, isArchived, onClose }: Props = $props();

  const isLocked = $derived(isArchived(ticketKey));

  const ticket = createResource(() => loadTicket(ticketKey));
  keepFresh(ticket.refresh);
  const data = $derived(ticket.data);
  // The open question is one of the comments.
  provideTicketReferences(() =>
    data ? [data.description, ...data.comments.map((comment) => comment.body)] : [],
  );

  let hasUnsavedText = $state(false);
  let hasUnsentComment = $state(false);
  // The box under the attachments, which also goes for files added in a comment.
  let compress = $state(true);

  // Closing, going back and following a link would all throw typed text away.
  beforeNavigate((navigation) => {
    if (!hasUnsavedText && !hasUnsentComment) return;
    // Leaving the site shows the browser's own question.
    if (navigation.type === 'leave') navigation.cancel();
    else if (!confirm('Discard the text you have not saved?')) navigation.cancel();
  });
</script>

<!-- Stays open until the page changes, so that cancelling the question above keeps the text. -->
<Dialog.Root
  bind:open={
    () => true,
    (open) => {
      if (!open) onClose();
    }
  }
>
  <Dialog.Content
    class="flex max-h-[92dvh] flex-col gap-0 overflow-y-auto p-0 sm:max-w-5xl md:flex-row md:overflow-hidden"
    onInteractOutside={(event: PointerEvent) => {
      // A click on a toast is not a click away from the ticket.
      if ((event.target as Element).closest('[data-sonner-toaster]')) event.preventDefault();
    }}
  >
    {#if data}
      <div class="min-w-0 flex-1 space-y-6 p-5 md:overflow-y-auto">
        {#if ticket.error}
          <p role="alert" class="text-destructive">{ticket.error}</p>
        {/if}
        <TicketText
          ticket={data}
          {isLocked}
          onChanged={ticket.refresh}
          bind:isDirty={hasUnsavedText}
        />
        <TicketRelations ticket={data} {isArchived} onChanged={ticket.refresh} />
        <Separator />
        <TicketAttachments ticket={data} {isLocked} onChanged={ticket.refresh} bind:compress />
        <Separator />
        <TicketActivity
          ticket={data}
          {isLocked}
          onChanged={ticket.refresh}
          {compress}
          bind:isDirty={hasUnsentComment}
        />
      </div>
      <TicketProperties ticket={data} {isLocked} onChanged={ticket.refresh} />
    {:else}
      <div class="p-5">
        <Dialog.Title>{ticketKey}</Dialog.Title>
        <p class="mt-2 text-muted-foreground">{ticket.error ?? 'Loading…'}</p>
      </div>
    {/if}
  </Dialog.Content>
</Dialog.Root>
