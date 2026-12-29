export const TICKET_STATUSES = [
  'Backlog',
  'Todo',
  'In Progress',
  'To Review',
  'Ready to Deploy',
  'Done',
  'Canceled',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const DEFAULT_TICKET_LIMIT = 20;

export const TICKET_SORTS = [
  'updatedAt',
  'createdAt',
  'key',
  'title',
  'status',
  'priority',
  'dueDate',
] as const;
export type TicketSort = (typeof TICKET_SORTS)[number];

export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export interface TicketFieldsDto {
  title?: string;
  description?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  labels?: string[];
  /** `YYYY-MM-DD`; `null` clears it, as for release, branch and thread link. */
  dueDate?: string | null;
  /** The version the ticket ships in, such as `0.95.0`. Free text. */
  release?: string | null;
  branch?: string | null;
  threadLink?: string | null;
}

export interface CreateTicketDto extends TicketFieldsDto {
  /** The project's key prefix. */
  project: string;
  title: string;
}

/** A ticket from another tracker, with its own number and dates. */
export interface ImportTicketDto extends CreateTicketDto {
  /** The ticket gets the key `PREFIX-number`. The project's next one when left out. */
  number?: number;
  /** ISO 8601 with a time zone, like the other timestamps here. */
  createdAt: string;
  /** Defaults to `createdAt`. */
  updatedAt?: string;
  startedAt?: string;
  /** Only with status `Done`. */
  completedAt?: string;
}

/** Changes made to what the ticket holds at that moment, so another writer's work stays. */
export interface PartialChangesDto {
  /** A new paragraph at the end of the description. Not with `description`. */
  appendDescription?: string;
  /** Not with `labels`, like `removeLabels`. */
  addLabels?: string[];
  removeLabels?: string[];
}

/** Only the changed fields. */
export interface UpdateTicketDto extends TicketFieldsDto, PartialChangesDto {
  /** Needed to change the title or description. */
  version?: number;
}

export interface TicketDto {
  key: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  labels: string[];
  dueDate: string | null;
  release: string | null;
  branch: string | null;
  threadLink: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  deletedAt: string | null;
}

export type TicketSummaryDto = Pick<
  TicketDto,
  'key' | 'title' | 'status' | 'priority' | 'labels' | 'dueDate' | 'updatedAt'
>;

/** For other services, which refer to tickets by id. */
export interface TicketRecord extends TicketDto {
  id: number;
  projectId: number;
}

export interface TicketSearch {
  projectIds: number[];
  /** Only these tickets. */
  ids?: number[];
  /** Any of these, when several are given. */
  status?: TicketStatus | TicketStatus[];
  /** Only tickets changed after this time: ISO 8601 with a time zone. */
  changedSince?: string;
  label?: string;
  /** The whole release, in any case. */
  release?: string;
  text?: string;
  /** Tickets that match `text` by something kept outside them, such as a comment. */
  textMatchIds?: number[];
  /** Lists the trash instead of the live tickets. */
  trash?: boolean;
  /** Defaults to `updatedAt`. */
  sort?: TicketSort;
  /** Defaults to newest first for the two timestamps and ascending otherwise. */
  order?: SortOrder;
  /** No limit when left out or `null`. */
  limit?: number | null;
  /** How many tickets to skip. Only used with a limit. */
  offset?: number;
}
