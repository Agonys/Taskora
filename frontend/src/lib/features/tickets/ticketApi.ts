import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
import type { paths } from '@taskora/api-client';

export type ListQuery = paths['/api/tickets']['get']['parameters']['query'];
export type SortField = NonNullable<ListQuery['sort']>;
export type LinkType = Schemas['Link']['type'];

export function listTickets(query: ListQuery): Promise<Schemas['ListedTicket'][]> {
  return unwrap(api.GET('/api/tickets', { params: { query } }));
}

/** A ticket with the question it is waiting on, if it has an open one. */
export async function loadTicket(key: string) {
  const [ticket, waiting] = await Promise.all([
    unwrap(api.GET('/api/tickets/{key}', { params: { path: { key } } })),
    unwrap(api.GET('/api/waiting')),
  ]);

  return { ...ticket, question: waiting.find((entry) => entry.key === ticket.key)?.question };
}

export type LoadedTicket = Awaited<ReturnType<typeof loadTicket>>;

export function createTicket(ticket: Schemas['CreateTicket']): Promise<Schemas['Ticket']> {
  return unwrap(api.POST('/api/tickets', { body: ticket }));
}

export function updateTicket(key: string, changes: Schemas['UpdateTicket']) {
  return unwrap(api.PATCH('/api/tickets/{key}', { params: { path: { key } }, body: changes }));
}

export function trashTicket(key: string) {
  return unwrap(api.DELETE('/api/tickets/{key}', { params: { path: { key } } }));
}

export function restoreTicket(key: string) {
  return unwrap(api.POST('/api/tickets/{key}/restore', { params: { path: { key } } }));
}

export function addComment(key: string, body: string) {
  return unwrap(
    api.POST('/api/tickets/{key}/comments', { params: { path: { key } }, body: { body } }),
  );
}

export function editComment(key: string, id: number, body: string) {
  return unwrap(
    api.PATCH('/api/tickets/{key}/comments/{id}', {
      params: { path: { key, id } },
      body: { body },
    }),
  );
}

export function deleteComment(key: string, id: number) {
  return unwrap(api.DELETE('/api/tickets/{key}/comments/{id}', { params: { path: { key, id } } }));
}

export function linkTickets(link: Schemas['Link']) {
  return unwrap(api.POST('/api/relations', { body: link }));
}

export function unlinkTickets(link: Schemas['Link']) {
  return unwrap(api.DELETE('/api/relations', { params: { query: link } }));
}

export function loadUploadLimits(projectKey: string): Promise<Schemas['ProjectUploadLimits']> {
  return unwrap(
    api.GET('/api/projects/{key}/upload-limits', { params: { path: { key: projectKey } } }),
  );
}

/** Where a file is opened or saved from. The session cookie goes along by itself. */
export function attachmentUrl(key: string, id: number): string {
  return `/api/tickets/${encodeURIComponent(key)}/attachments/${id}`;
}

export function uploadAttachment(key: string, file: File, optimize: boolean) {
  const form = new FormData();
  form.set('file', file);

  return unwrap(
    api.POST('/api/tickets/{key}/attachments', {
      params: { path: { key }, query: { optimize: optimize ? 'true' : 'false' } },
      // The generated type has a string for the file; what is sent is the form.
      body: { file: file.name },
      bodySerializer: () => form,
    }),
  );
}

export function deleteAttachment(key: string, id: number) {
  return unwrap(
    api.DELETE('/api/tickets/{key}/attachments/{id}', { params: { path: { key, id } } }),
  );
}
