import type { TicketStatus } from '../tickets/tickets.dto.js';

export const RELATION_TYPES = ['parent', 'blocks', 'related'] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

/** "`from` is the parent of `to`", "`from` blocks `to`" or "`from` and `to` are related". */
export interface LinkTicketsDto {
  from: string;
  to: string;
  type: RelationType;
  remove?: boolean;
}

/** What the other ticket is to this one. */
export type RelationKind = 'parent' | 'child' | 'blocks' | 'blocked_by' | 'related';

export interface RelationDto {
  kind: RelationKind;
  key: string;
  title: string;
  status: TicketStatus;
  trashed: boolean;
}

export interface ParentDto {
  key: string;
  title: string;
}
