<script lang="ts">
  import * as Tabs from '#lib/shared/components/ui/tabs/index.js';
  import { isChanged, type CommentDraft } from './commentDraft.ts';
  import type { LoadedTicket } from './ticketApi.ts';
  import TicketComments from './TicketComments.svelte';
  import TicketHistory from './TicketHistory.svelte';

  type Props = {
    ticket: LoadedTicket;
    isLocked: boolean;
    onChanged: () => Promise<void>;
    compress: boolean;
    isDirty: boolean;
  };

  let { ticket, isLocked, onChanged, compress, isDirty = $bindable() }: Props = $props();

  let tab = $state('comments');
  // Held here, so that looking at the history keeps a half-written comment.
  let comment = $state('');
  let draft = $state<CommentDraft>();

  const count = $derived.by(() => {
    const shown = ticket.comments.length;
    const counted = `${shown} ${shown === 1 ? 'comment' : 'comments'}`;
    // More only when some were deleted.
    if (ticket.commentsInTotal === shown) return counted;
    return `${counted} (${ticket.commentsInTotal} in total)`;
  });

  // Not for a comment that is no longer shown, such as one of the ticket open before.
  const hasUnsavedEdit = $derived(
    draft !== undefined && isChanged(draft) && ticket.comments.some(({ id }) => id === draft?.id),
  );

  $effect(() => {
    isDirty = comment.trim() !== '' || hasUnsavedEdit;
  });
</script>

<section class="space-y-2">
  <h3 class="font-semibold">Activity</h3>
  <Tabs.Root bind:value={tab}>
    <Tabs.List>
      <Tabs.Trigger value="comments">{count}</Tabs.Trigger>
      <Tabs.Trigger value="history">History</Tabs.Trigger>
    </Tabs.List>
    <Tabs.Content value="comments">
      <TicketComments {ticket} {isLocked} {onChanged} {compress} bind:body={comment} bind:draft />
    </Tabs.Content>
    <Tabs.Content value="history">
      <TicketHistory history={ticket.history} />
    </Tabs.Content>
  </Tabs.Root>
</section>
