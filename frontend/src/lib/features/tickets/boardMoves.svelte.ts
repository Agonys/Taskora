import { SvelteMap } from 'svelte/reactivity';
import { SOURCES, TRIGGERS, type DndEvent } from 'svelte-dnd-action';
import { toast } from 'svelte-sonner';
import type { Schemas } from '#lib/shared/api/client.ts';
import { errorMessage } from '#lib/shared/api/errors.ts';
import { STATUSES } from './fields.ts';
import { updateTicket } from './ticketApi.ts';

type Status = Schemas['TicketStatus'];

/** `id` is what svelte-dnd-action tells the cards apart by. */
export type BoardCard = Schemas['TicketSummary'] & { id: string };

export type Columns = Record<Status, BoardCard[]>;

export type BoardMoves = ReturnType<typeof createBoardMoves>;

/**
 * The cards of each column. While a card is dragged they stay as the drag has them, and a moved
 * card stays in its new column until the server has answered, whatever a refresh brings meanwhile.
 */
export function createBoardMoves(
  tickets: () => Schemas['TicketSummary'][],
  refresh: () => Promise<void>,
) {
  let dragged = $state.raw<Columns>();
  // The object tells a move apart from a later one of the same ticket.
  const pending = new SvelteMap<string, { status: Status }>();

  const columns = $derived(dragged ?? groupByStatus(tickets(), pending));

  async function move(card: BoardCard, status: Status): Promise<void> {
    const change = { status };
    pending.set(card.key, change);
    try {
      await updateTicket(card.key, { status });
    } catch (error) {
      toast.error(`${card.key} stays in ${card.status}: ${errorMessage(error)}`);
    }
    await refresh();
    if (pending.get(card.key) === change) pending.delete(card.key);
  }

  function drop(key: string): void {
    if (!dragged) return;
    const status = STATUSES.find((name) => dragged?.[name].some((card) => card.id === key));
    const card = status && dragged[status].find((each) => each.id === key);
    dragged = undefined;
    // The card still has the status it was picked up with.
    if (card && card.status !== status) void move(card, status);
  }

  return {
    get columns() {
      return columns;
    },
    consider(status: Status, { items, info }: DndEvent<BoardCard>): void {
      dragged = { ...columns, [status]: items };
      // A drag by keyboard ends with this, not with a `finalize`.
      if (info.trigger === TRIGGERS.DRAG_STOPPED) drop(info.id);
    },
    finalize(status: Status, { items, info }: DndEvent<BoardCard>): void {
      const isKeyboard = info.source === SOURCES.KEYBOARD;
      // A dragged-from column is told after the dropped-into one, which has settled the drop.
      if (!isKeyboard && info.trigger === TRIGGERS.DROPPED_INTO_ANOTHER) return;

      dragged = { ...columns, [status]: items };
      // By keyboard the card is still held, and may pass through further columns.
      if (!isKeyboard) drop(info.id);
    },
  };
}

function groupByStatus(
  tickets: Schemas['TicketSummary'][],
  pending: ReadonlyMap<string, { status: Status }>,
): Columns {
  const columns = Object.fromEntries(STATUSES.map((status) => [status, []])) as unknown as Columns;
  for (const ticket of tickets) {
    const status = pending.get(ticket.key)?.status ?? ticket.status;
    columns[status].push({ ...ticket, id: ticket.key });
  }

  return columns;
}
