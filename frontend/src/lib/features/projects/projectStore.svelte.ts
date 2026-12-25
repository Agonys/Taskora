import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
import { attempt } from '#lib/shared/api/errors.ts';
import { createResource } from '#lib/shared/api/resource.svelte.ts';

const STORAGE_KEY = 'taskora.project';

const projects = createResource(() => unwrap(api.GET('/api/projects')));
let chosenKey = $state(readChoice());

/** The projects, and which one the ticket pages show. */
export const projectStore = {
  get isLoaded() {
    return projects.data !== undefined;
  },
  get error() {
    return projects.error;
  },
  get all(): Schemas['Project'][] {
    return projects.data ?? [];
  },
  get active(): Schemas['Project'][] {
    return this.all.filter((project) => !project.archived);
  },
  /** The chosen project, or the first one while there is no usable choice. */
  get current(): Schemas['Project'] | undefined {
    return this.active.find((project) => project.key === chosenKey) ?? this.active[0];
  },
  /** Whether the ticket's project is archived, which locks the ticket. */
  isArchivedTicket(ticketKey: string): boolean {
    const [prefix] = ticketKey.trim().toUpperCase().split('-');
    return this.all.some((project) => project.key === prefix && project.archived);
  },
  select(key: string): void {
    chosenKey = key;
    try {
      localStorage.setItem(STORAGE_KEY, key);
    } catch {
      // Only a convenience: without storage the choice lasts until the page is closed.
    }
  },
  refresh: projects.refresh,

  async create(project: Schemas['CreateProject']): Promise<boolean> {
    const worked = await attempt(async () => {
      const created = await unwrap(api.POST('/api/projects', { body: project }));
      this.select(created.key);
    });
    await projects.refresh();

    return worked;
  },

  async uploadIcon(key: string, file: File): Promise<boolean> {
    const form = new FormData();
    form.set('file', file);
    const worked = await attempt(() =>
      unwrap(
        api.PUT('/api/projects/{key}/icon', {
          params: { path: { key } },
          // The generated type has a string for the file; what is sent is the form.
          body: { file: file.name },
          bodySerializer: () => form,
        }),
      ),
    );
    await projects.refresh();

    return worked;
  },

  async update(key: string, changes: Schemas['UpdateProject']): Promise<boolean> {
    const worked = await attempt(() =>
      unwrap(api.PATCH('/api/projects/{key}', { params: { path: { key } }, body: changes })),
    );
    await projects.refresh();

    return worked;
  },
};

function readChoice(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}
