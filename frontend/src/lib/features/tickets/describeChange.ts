import type { Schemas } from '#lib/shared/api/client.ts';
import { RELATION_NAMES } from './relationKinds.ts';

const FIELD_NAMES: Record<string, string> = {
  dueDate: 'due date',
  threadLink: 'thread link',
};

/** A history entry in words. */
export function describeChange({ field, oldValue, newValue }: Schemas['Activity']): string {
  if (field === 'created') return 'created the ticket';
  if (field === 'deletedAt') return newValue ? 'moved it to the trash' : 'restored it';
  if (field === 'relation') {
    return newValue
      ? `added a link: ${describeRelation(newValue)}`
      : `removed a link: ${describeRelation(oldValue ?? '')}`;
  }
  if (field === 'attachment') {
    return newValue ? `attached ${newValue}` : `deleted the file ${oldValue}`;
  }
  // Without the text, which the server leaves out.
  if (field === 'comment') return `${newValue} a comment`;
  // A whole description would drown the list.
  if (field === 'description') return 'changed the description';

  const name = FIELD_NAMES[field] ?? field;

  return `changed ${name} from ${oldValue || 'nothing'} to ${newValue || 'nothing'}`;
}

/** The server writes these as `blocked_by BIL-2`. */
function describeRelation(value: string): string {
  const [kind = '', key = ''] = value.split(' ');
  const name = (RELATION_NAMES as Record<string, string | undefined>)[kind] ?? kind;

  return `${name} ${key}`;
}
