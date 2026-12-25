import type { CommentDto } from '../comments/comments.dto.js';
import type { TicketSummaryDto } from '../tickets/tickets.dto.js';

export interface WaitingTicketDto extends TicketSummaryDto {
  /** `null` when the ticket only waits for review. */
  question: CommentDto | null;
}
