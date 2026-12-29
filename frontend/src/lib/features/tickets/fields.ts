import type { Schemas } from '#lib/shared/api/client.ts';

type Status = Schemas['TicketStatus'];
type Priority = Schemas['TicketPriority'];

// Records, so that a value added by the backend fails the type check here.
export const STATUS_DOTS: Record<Status, string> = {
  Backlog: 'bg-zinc-500',
  Todo: 'bg-zinc-300',
  'In Progress': 'bg-sky-400',
  'To Review': 'bg-amber-400',
  'Ready to Deploy': 'bg-violet-400',
  Done: 'bg-emerald-400',
  Canceled: 'bg-red-400',
};

export const PRIORITIES_SHOWN: Record<Priority, { label: string; color: string }> = {
  none: { label: 'None', color: 'text-muted-foreground' },
  low: { label: 'Low', color: 'text-muted-foreground' },
  medium: { label: 'Medium', color: 'text-sky-400' },
  high: { label: 'High', color: 'text-amber-400' },
  urgent: { label: 'Urgent', color: 'text-red-400' },
};

// In the order they were declared above, which is the order of the workflow.
export const STATUSES = Object.keys(STATUS_DOTS) as Status[];
export const PRIORITIES = Object.keys(PRIORITIES_SHOWN) as Priority[];
