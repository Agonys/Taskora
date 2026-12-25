<script lang="ts">
  import * as Tabs from '#lib/shared/components/ui/tabs/index.js';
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

  $effect(() => {
    isDirty = comment.trim() !== '';
  });
</script>

<section class="space-y-2">
  <h3 class="font-semibold">Activity</h3>
  <Tabs.Root bind:value={tab}>
    <Tabs.List>
      <Tabs.Trigger value="comments">Comments ({ticket.comments.length})</Tabs.Trigger>
      <Tabs.Trigger value="history">History</Tabs.Trigger>
    </Tabs.List>
    <Tabs.Content value="comments">
      <TicketComments {ticket} {isLocked} {onChanged} {compress} bind:body={comment} />
    </Tabs.Content>
    <Tabs.Content value="history">
      <TicketHistory history={ticket.history} />
    </Tabs.Content>
  </Tabs.Root>
</section>
