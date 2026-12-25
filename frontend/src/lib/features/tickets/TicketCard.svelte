<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import LabelChip from './LabelChip.svelte';
  import PriorityText from './PriorityText.svelte';

  type Props = { ticket: Schemas['TicketSummary'] };

  const { ticket }: Props = $props();

  const href = $derived(resolve('/(app)/(tickets)/tickets/[key]', { key: ticket.key }));
</script>

<!-- The title is a link for keyboard users; the card is a wider target for the mouse. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class="cursor-pointer space-y-2 rounded-lg border bg-card p-3 text-sm hover:border-primary"
  onclick={(event) => {
    // The link opens itself, also in a new tab.
    if (!(event.target as Element).closest('a')) void goto(href);
  }}
>
  <a {href} draggable="false" class="block break-words">{ticket.title}</a>
  {#if ticket.labels.length}
    <div class="flex flex-wrap gap-1">
      {#each ticket.labels as label (label)}
        <LabelChip {label} />
      {/each}
    </div>
  {/if}
  <div class="flex items-center justify-between gap-2">
    <span class="text-xs text-muted-foreground">{ticket.key}</span>
    <PriorityText priority={ticket.priority} />
  </div>
</div>
