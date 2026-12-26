/** A comment being edited. */
export interface CommentDraft {
  id: number;
  body: string;
  /** The stored text the edit started from. */
  before: string;
  /** How the editor writes that text before anything is typed: in its own style. */
  baseline?: string;
}

/** Whether something was typed. The editor's restyling alone is not a change. */
export function isChanged({ body, before, baseline }: CommentDraft): boolean {
  return body !== before && body !== baseline;
}
