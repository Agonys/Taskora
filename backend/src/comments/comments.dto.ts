import type { AuthorDto } from '../common/actor.js';

export interface CreateCommentDto {
  body: string;
  /** Opens a question for the user. */
  needsUser?: boolean;
  /** The orchestrator closes open questions with this; the user's comments always do. */
  resolves?: boolean;
}

export interface CommentDto {
  id: number;
  author: AuthorDto;
  body: string;
  needsUser: boolean;
  resolves: boolean;
  createdAt: string;
}
