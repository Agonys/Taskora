import type { AuthorDto } from '../common/actor.js';

export interface CreateCommentDto {
  body: string;
  /** Opens a question for the user. */
  needsUser?: boolean;
  /** The orchestrator closes open questions with this; the user's comments always do. */
  resolves?: boolean;
}

/** A comment from another tracker. */
export interface ImportCommentDto {
  body: string;
  /** ISO 8601 with a time zone. */
  createdAt: string;
  /** Who wrote it there. The caller's name when left out. */
  author?: string;
}

export interface UpdateCommentDto {
  body: string;
}

export interface CommentDto {
  id: number;
  author: AuthorDto;
  body: string;
  needsUser: boolean;
  resolves: boolean;
  createdAt: string;
}
