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
  status?: TicketStatus;
  label?: string;
  /** Looked for in key, title and description. */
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

export interface GetTicketDto {
  comments?: boolean;
  history?: boolean;
}

export interface TicketDetailDto extends TicketDto {
  relations: RelationDto[];
  attachments: AttachmentDto[];
  comments?: CommentDto[];
  history?: ActivityDto[];
}
