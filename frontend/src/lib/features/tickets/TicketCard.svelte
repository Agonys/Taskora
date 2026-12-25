<script lang="ts">
  import Calendar from '@lucide/svelte/icons/calendar';
  import MessageCircleQuestionMark from '@lucide/svelte/icons/message-circle-question-mark';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import { formatDate, formatDay, isPastDate } from '#lib/shared/format.ts';
  import LabelChip from './LabelChip.svelte';
  import PriorityBadge from './PriorityBadge.svelte';
  import StatusIcon from './StatusIcon.svelte';
  import { waitingStore } from './waitingStore.svelte.ts';

  type Props = {
    ticket: Schemas['TicketSummary'];
    /** The column the card is in, which a move changes before the ticket does. */
    status: Schemas['TicketStatus'];
  };

  const { ticket, status }: Props = $props();

  const href = $derived(resolve('/(app)/(tickets)/tickets/[key]', { key: ticket.key }));
  const hasQuestion = $derived(
    waitingStore.all.some((entry) => entry.key === ticket.key && entry.question),
  );
  // A finished or dropped ticket is no longer late.
  const isOverdue = $derived(
    ticket.dueDate !== null &&
      status !== 'Done' &&
      status !== 'Canceled' &&
      isPastDate(ticket.dueDate),
  );
</script>

<!-- The title is a link for keyboard users; the card is a wider target for the mouse. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class="cursor-pointer space-y-2.5 rounded-lg border bg-card p-3.5 text-sm shadow-sm hover:border-primary"
  onclick={(event) => {
    // The link opens itself, also in a new tab.
    if (!(event.target as Element).closest('a')) void goto(href);
  }}
>
  <div class="space-y-1">
    <div class="flex items-center justify-between gap-2 text-xs">
      <span class="text-muted-foreground">{ticket.key}</span>
      {#if hasQuestion}
        <span class="inline-flex items-center gap-1 font-medium text-amber-300">
          <MessageCircleQuestionMark class="size-3.5" aria-hidden="true" /> Open question
        </span>
      {/if}
    </div>
    <div class="flex items-start gap-2">
      <span class="flex h-5 items-center"><StatusIcon {status} /></span>
      <a
        {href}
        draggable="false"
        title={ticket.title}
        class="line-clamp-2 min-w-0 leading-5 font-medium break-words"
      >
        {ticket.title}
      </a>
    </div>
  </div>

  {#if ticket.labels.length}
    <div class="flex flex-wrap gap-1.5">
      {#each ticket.labels as label (label)}
        <LabelChip {label} outlined />
      {/each}
    </div>
  {/if}

  {#if ticket.priority !== 'none' || ticket.dueDate}
    <div class="flex flex-wrap items-center gap-2">
      {#if ticket.priority !== 'none'}
        <PriorityBadge priority={ticket.priority} />
      {/if}
      {#if ticket.dueDate}
        <span
          class="inline-flex items-center gap-1 text-xs {isOverdue
            ? 'font-medium text-destructive'
            : 'text-muted-foreground'}"
        >
          {#if isOverdue}
            <TriangleAlert class="size-3.5" aria-hidden="true" />
            <span class="sr-only">Overdue:</span>
          {:else}
            <Calendar class="size-3.5" aria-hidden="true" />
            <span class="sr-only">Due:</span>
          {/if}
          {formatDate(ticket.dueDate)}
        </span>
      {/if}
    </div>
  {/if}

  <p class="text-xs text-muted-foreground">Updated {formatDay(ticket.updatedAt)}</p>
</div>
