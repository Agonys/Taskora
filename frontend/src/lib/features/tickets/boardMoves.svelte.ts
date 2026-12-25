import { SvelteMap } from 'svelte/reactivity';
import { SOURCES, TRIGGERS, type DndEvent } from 'svelte-dnd-action';
import { toast } from 'svelte-sonner';
import type { Schemas } from '#lib/shared/api/client.ts';
import { errorMessage } from '#lib/shared/api/errors.ts';
import { columnDuringDrag, holdsDraggedCard } from './dragColumns.ts';
import { STATUSES } from './fields.ts';
import { updateTicket } from './ticketApi.ts';

type Status = Schemas['TicketStatus'];

/**
 * `id` is what svelte-dnd-action tells the cards apart by. `slot` is set during a drag: the
 * outline where the card was picked up, or the library's unseen card in the column under it.
 */
export type BoardCard = Schemas['ListedTicket'] & { id: string; slot?: 'placeholder' | 'unseen' };

export type Columns = Record<Status, BoardCard[]>;

export type BoardMoves = ReturnType<typeof createBoardMoves>;

type Drag = {
  id: string;
  source: Status;
  /** The columns as they were when the card was picked up. */
  before: Columns;
  columns: Columns;
  /** The column the card would move to, if dropped now. */
  target: Status | undefined;
};

/**
 * The cards of each column. While a card is dragged they stay as the drag has them, and a moved
 * card stays in its new column until the server has answered, whatever a refresh brings meanwhile.
 */
export function createBoardMoves(
  tickets: () => Schemas['ListedTicket'][],
  refresh: () => Promise<void>,
) {
  let drag = $state.raw<Drag>();
  // The object tells a move apart from a later one of the same ticket.
  const pending = new SvelteMap<string, { status: Status }>();

  const columns = $derived(drag?.columns ?? groupByStatus(tickets(), pending));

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

  function drop(status: Status): void {
    if (!drag) return;
    const { before, source, id } = drag;
    drag = undefined;
    const card = before[source].find((each) => each.id === id);
    if (card && status !== source) void move(card, status);
  }

  /** Shows what the library proposes for one column, as far as the board follows it. */
  function hold(status: Status, { items, info }: DndEvent<BoardCard>): void {
    const current = drag ?? {
      id: info.id,
      source: status,
      before: columns,
      columns,
      target: undefined,
    };
    const isSource = status === current.source;
    // By keyboard there is no card under a pointer: the card itself has to move.
    const column =
      info.source === SOURCES.KEYBOARD
        ? items
        : columnDuringDrag(current.before[status], items, current.id, isSource);

    let { target } = current;
    if (holdsDraggedCard(items, current.id)) target = isSource ? undefined : status;
    else if (target === status) target = undefined;

    drag = { ...current, columns: { ...current.columns, [status]: column }, target };
  }

  return {
    get columns() {
      return columns;
    },
    /** The column to highlight: the one under the card, unless the card came from it. */
    get target() {
      return drag?.target;
    },
    consider(status: Status, event: DndEvent<BoardCard>): void {
      hold(status, event);
      // A drag by keyboard ends with this, not with a `finalize`.
      if (event.info.trigger === TRIGGERS.DRAG_STOPPED) drop(status);
    },
    finalize(status: Status, event: DndEvent<BoardCard>): void {
      // By keyboard the card is still held, and may pass through further columns.
      if (event.info.source === SOURCES.KEYBOARD) hold(status, event);
      // A dragged-from column is told after the dropped-into one, which has settled the drop.
      else if (event.info.trigger !== TRIGGERS.DROPPED_INTO_ANOTHER) drop(status);
    },
  };
}

function groupByStatus(
  tickets: Schemas['ListedTicket'][],
  pending: ReadonlyMap<string, { status: Status }>,
): Columns {
  const columns = Object.fromEntries(STATUSES.map((status) => [status, []])) as unknown as Columns;
  for (const ticket of tickets) {
    const status = pending.get(ticket.key)?.status ?? ticket.status;
    columns[status].push({ ...ticket, id: ticket.key });
  }

  return columns;
}
