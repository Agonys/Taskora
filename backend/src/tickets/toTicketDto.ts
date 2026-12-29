import type { TicketDto, TicketRecord } from './tickets.dto.js';

/** Picks the public fields, so ids never reach a caller. */
export function toDto(row: TicketRecord): TicketDto {
  return {
    key: row.key,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    labels: row.labels,
    dueDate: row.dueDate,
    release: row.release,
    branch: row.branch,
    threadLink: row.threadLink,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    deletedAt: row.deletedAt,
  };
}
