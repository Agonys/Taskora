/* The events svelte-dnd-action sends. It exports their types but doesn't add them to elements. */
import type { DndEvent } from 'svelte-dnd-action';
import type { BoardCard } from './boardMoves.svelte.ts';

declare module 'svelte/elements' {
  interface DOMAttributes {
    onconsider?: (event: CustomEvent<DndEvent<BoardCard>>) => void;
    onfinalize?: (event: CustomEvent<DndEvent<BoardCard>>) => void;
  }
}
