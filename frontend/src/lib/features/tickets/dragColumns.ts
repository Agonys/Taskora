import { SHADOW_ITEM_MARKER_PROPERTY_NAME } from 'svelte-dnd-action';
import type { BoardCard } from './boardMoves.svelte.ts';

/** Whether the card is among the items the library proposes for a column. */
export function holdsDraggedCard(proposed: BoardCard[], draggedId: string): boolean {
  return proposed.some((card) => card.id === draggedId || isShadow(card));
}

/**
 * What a column shows while a card is dragged by pointer, so that no other card moves before the
 * drop. svelte-dnd-action marks where the card would land with a copy of it, its "shadow", among
 * the items it proposes; the column has to render that one, but not where the library put it.
 */
export function columnDuringDrag(
  before: BoardCard[],
  proposed: BoardCard[],
  draggedId: string,
  isSource: boolean,
): BoardCard[] {
  const shadow = proposed.find(isShadow);

  // The dragged card's place stays open, whether or not the pointer is still over its column.
  if (isSource) {
    return before.map((card) => {
      if (card.id !== draggedId) return card;
      return { ...(shadow ?? { ...card, id: `placeholder:${card.id}` }), slot: 'placeholder' };
    });
  }

  // Elsewhere it goes last and takes no room.
  return shadow ? [...before, { ...shadow, slot: 'unseen' }] : before;
}

function isShadow(card: BoardCard): boolean {
  return SHADOW_ITEM_MARKER_PROPERTY_NAME in card;
}
