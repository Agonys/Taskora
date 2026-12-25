<script lang="ts">
  import { fromAction } from 'svelte/attachments';
  import { dndzone, type DndEvent } from 'svelte-dnd-action';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import type { BoardCard, BoardMoves } from './boardMoves.svelte.ts';
  import StatusIcon from './StatusIcon.svelte';
  import TicketCard from './TicketCard.svelte';

  type Props = { status: Schemas['TicketStatus']; board: BoardMoves };

  const { status, board }: Props = $props();

  const cards = $derived(board.columns[status]);
</script>

<section class="group flex min-h-0 min-w-0 flex-col rounded-lg bg-muted p-2">
  <h2 class="flex items-center gap-2 px-1 pt-1 pb-3 text-sm font-semibold">
    <StatusIcon {status} />
    {status}
    <span class="font-normal text-muted-foreground">{cards.length}</span>
  </h2>
  <!-- The padding keeps a focused card's outline from being clipped by the scrolling. The
    scrollbar is only made transparent, so the cards don't move when it shows. -->
  <ul
    class="-m-0.5 min-h-0 flex-1 [scrollbar-color:transparent_transparent] space-y-2 overflow-y-auto rounded-md p-0.5 group-hover:[scrollbar-color:auto] group-has-focus-visible:[scrollbar-color:auto]"
    aria-label={status}
    {@attach fromAction(dndzone, () => ({
      items: cards,
      type: 'ticket',
      dropTargetStyle: {},
      dropTargetClasses: ['ring-1', 'ring-primary/50'],
    }))}
    onconsider={(event: CustomEvent<DndEvent<BoardCard>>) => {
      board.consider(status, event.detail);
    }}
    onfinalize={(event: CustomEvent<DndEvent<BoardCard>>) => {
      board.finalize(status, event.detail);
    }}
  >
    {#each cards as card (card.id)}
      <!-- `relative` keeps the card's screen-reader text, which is positioned absolutely, inside the
        scrolling column instead of stretching the page. -->
      <li class="relative rounded-lg" aria-label={card.title}>
        <TicketCard ticket={card} {status} />
      </li>
    {/each}
  </ul>
</section>
