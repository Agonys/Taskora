import type { Schemas } from '#lib/shared/api/client.ts';

type Kind = Schemas['Relation']['kind'];

/** What the other ticket is to this one, as the page says it. */
export const RELATION_NAMES: Record<Kind, string> = {
  parent: 'Parent',
  child: 'Subtask',
  blocks: 'Blocks',
  blocked_by: 'Blocked by',
  related: 'Related',
};

export const RELATION_KINDS = Object.keys(RELATION_NAMES) as Kind[];

/** The link the server stores for "`other` is the `kind` of `key`". */
export function toLink(kind: Kind, key: string, other: string): Schemas['Link'] {
  switch (kind) {
    // A parent link points from the parent to the child.
    case 'parent':
      return { from: other, to: key, type: 'parent' };
    case 'child':
      return { from: key, to: other, type: 'parent' };
    case 'blocks':
      return { from: key, to: other, type: 'blocks' };
    case 'blocked_by':
      return { from: other, to: key, type: 'blocks' };
    case 'related':
      return { from: key, to: other, type: 'related' };
  }
}
