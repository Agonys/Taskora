import type { AuthorDto } from '../common/actor.js';

export interface ActivityChange {
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

export interface ActivityDto extends ActivityChange {
  author: AuthorDto;
  createdAt: string;
}
