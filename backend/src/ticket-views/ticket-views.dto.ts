import type { ActivityDto } from '../activity/activity.dto.js';
import type { AttachmentDto } from '../attachments/attachments.dto.js';
import type { CommentDto } from '../comments/comments.dto.js';
import type { ParentDto, RelationDto } from '../relations/relations.dto.js';
import type {
  SortOrder,
  TicketDto,
  TicketSort,
  TicketStatus,
  TicketSummaryDto,
} from '../tickets/tickets.dto.js';

export interface ListTicketsDto {
  /** The project's key prefix. */
  project: string;
  /** Any of these, when several are given. */
  status?: TicketStatus | TicketStatus[];
  /** Only tickets changed after this time: ISO 8601 with a time zone. */
  changedSince?: string;
  label?: string;
  /** The whole release, in any case. */
  release?: string;
  /** Looked for in key, title, description and comments. */
  text?: string;
  /** Only tickets that wait for the user. */
  waiting?: boolean;
  /** Lists the trash instead. */
  trash?: boolean;
  sort?: TicketSort;
  order?: SortOrder;
  /** Defaults to 20; `null` lists all. */
  limit?: number | null;
}

export interface ListedTicketDto extends TicketSummaryDto {
  /** `null` also when the parent is in the trash. */
  parent: ParentDto | null;
}

export interface ListPageDto extends Omit<ListTicketsDto, 'limit'> {
  /** Defaults to 20. */
  limit?: number;
  /** How many matching tickets to skip. */
  offset?: number;
}

export interface PagedTicketDto extends ListedTicketDto {
  release: string | null;
  /** Keys of the unfinished tickets that block this one. */
  blockedBy: string[];
}

export interface TicketPageDto {
  tickets: PagedTicketDto[];
  /** The offset of the next page; `null` when this is the last one. */
  nextOffset: number | null;
}

export interface GetTicketDto {
  comments?: boolean;
  history?: boolean;
}

export interface TicketDetailDto extends TicketDto {
  relations: RelationDto[];
  attachments: AttachmentDto[];
  comments?: CommentDto[];
  /** With the comments: how many there have been, deleted ones included. */
  commentsInTotal?: number;
  history?: ActivityDto[];
}
