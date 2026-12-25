<script lang="ts">
  import { fromAction } from 'svelte/attachments';
  import { dndzone, type DndEvent } from 'svelte-dnd-action';
  import type { Schemas } from '#lib/shared/api/client.ts';
  import type { BoardCard, BoardMoves } from './boardMoves.svelte.ts';
  import TicketCard from './TicketCard.svelte';

  type Props = { status: Schemas['TicketStatus']; board: BoardMoves };

  const { status, board }: Props = $props();

  const cards = $derived(board.columns[status]);
</script>

<section class="flex min-w-0 flex-col rounded-lg bg-muted p-2">
  <h2 class="px-1 pb-2 text-xs font-bold text-muted-foreground uppercase">
    {status} · {cards.length}
  </h2>
  <ul
    class="min-h-24 flex-1 space-y-2 rounded-md"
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
      <li class="rounded-lg" aria-label={card.title}>
        <TicketCard ticket={card} />
      </li>
    {/each}
  </ul>
</section>
