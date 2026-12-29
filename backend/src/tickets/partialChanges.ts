import { DomainError } from '../common/errors.js';
import { findByName, isSameName } from '../labels/labels.dto.js';
import { requireText } from '../common/validation.js';
import type { TicketRecord, UpdateTicketDto } from './tickets.dto.js';

/**
 * The input with its partial changes turned into new values of whole fields. Call inside the
 * transaction that saves them, so nothing changes in between.
 */
export function withPartialChanges(ticket: TicketRecord, input: UpdateTicketDto): UpdateTicketDto {
  const { appendDescription, addLabels, removeLabels, ...fields } = input;

  if (appendDescription !== undefined) {
    if (fields.description !== undefined) {
      throw new DomainError('invalid', 'Send either description or appendDescription.');
    }
    fields.description = append(ticket.description, appendDescription);
  }

  if (addLabels || removeLabels) {
    if (fields.labels) {
      throw new DomainError('invalid', 'Send either labels, or addLabels and removeLabels.');
    }
    fields.labels = changeLabels(ticket.labels, addLabels ?? [], removeLabels ?? []);
  }

  return fields;
}

function append(description: string, addition: string): string {
  // Only checked, not used: trimming would break text that starts with an indented code block.
  requireText(addition, 'appendDescription');
  if (!description.trim()) return addition;

  return `${description.trimEnd()}\n\n${addition}`;
}

function changeLabels(labels: string[], add: string[], remove: string[]): string[] {
  const removed = remove.map((label) => label.trim());
  const both = add.find((label) => removed.some((other) => isSameName(other, label.trim())));
  if (both !== undefined) {
    throw new DomainError('invalid', `Either add or remove the label "${both.trim()}", not both.`);
  }

  // Written the same, or else differing only in case.
  const dropped = new Set(
    removed.map(
      (wanted) =>
        findByName(
          labels.map((name) => ({ name })),
          wanted,
        )?.name,
    ),
  );

  return [...labels.filter((label) => !dropped.has(label)), ...add];
}
