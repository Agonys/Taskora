/** The routes a ticket popup can open over. */
export type TicketView =
  '/(app)/(tickets)/board' | '/(app)/(tickets)/list' | '/(app)/(tickets)/waiting';

const VIEWS: readonly string[] = [
  '/(app)/(tickets)/board',
  '/(app)/(tickets)/list',
  '/(app)/(tickets)/waiting',
] satisfies TicketView[];

// The board is the landing page, so a popup opened by its address lies over it.
let last = $state<TicketView>('/(app)/(tickets)/board');

/** The view last shown, which stays behind the popup and is where closing it leads. */
export const ticketView = {
  get last() {
    return last;
  },
  /** Ignores routes that are not a view, such as the popup's own. */
  remember(route: string | null): void {
    if (route && VIEWS.includes(route)) last = route as TicketView;
  },
};
