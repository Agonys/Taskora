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
  // The count, too, only changes once the card is dropped.
  const count = $derived(cards.filter((card) => card.slot !== 'unseen').length);
</script>

<section
  class={[
    'flex min-w-0 flex-col rounded-lg border-x border-b bg-muted',
    board.target === status ? 'border-primary/50' : 'border-transparent',
  ]}
>
  <!-- Stays at the top of the board while the columns scroll under it. -->
  <h2
    class="sticky top-0 z-10 flex items-center gap-2 rounded-t-lg border-t border-inherit bg-muted p-3 text-sm font-semibold"
  >
    <StatusIcon {status} />
    {status}
    <span class="font-normal text-muted-foreground">{count}</span>
  </h2>
  <!-- As tall as the column, so that a card can be dropped anywhere in it. -->
  <ul
    class="min-h-24 flex-1 space-y-2 px-[7px] pb-[7px]"
    aria-label={status}
    {@attach fromAction(dndzone, () => ({
      items: cards,
      type: 'ticket',
      // The board highlights the column itself: the library would mark every column.
      dropTargetStyle: {},
      // The dragged card keeps its size, also over a column where its shadow takes no room.
      morphDisabled: true,
      // A swipe over a card scrolls the board; only a card held this long (ms) is dragged.
      delayTouchStart: 200,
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
        scrolling board instead of stretching the page. A card far off screen is not rendered until
        scrolled near: until it has been once, it takes a typical card's height. The clip margin keeps
        the card's shadow, which this would otherwise cut off. -->
      <li
        class={[
          'relative rounded-lg [contain-intrinsic-size:auto_148px] [content-visibility:auto] [overflow-clip-margin:4px]',
          card.slot === 'unseen' && 'h-0 overflow-hidden',
        ]}
        aria-label={card.title}
      >
        <!-- A placeholder is the card itself unseen, which gives it the card's size. -->
        <div class={card.slot && 'invisible'}>
          <TicketCard ticket={card} {status} />
        </div>
        {#if card.slot === 'placeholder'}
          <div
            class="visible absolute inset-0 rounded-lg border border-dashed border-muted-foreground/40"
            aria-hidden="true"
          ></div>
        {/if}
      </li>
    {/each}
  </ul>
</section>
