import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';
import { createResource } from '#lib/shared/api/resource.svelte.ts';

const labels = createResource(() => unwrap(api.GET('/api/labels')));

/** The labels of all projects, for their colors, the suggestions and the Labels page. */
export const labelStore = {
  get isLoaded() {
    return labels.data !== undefined;
  },
  get error() {
    return labels.error;
  },
  inProject(projectKey: string): Schemas['Label'][] {
    return (labels.data ?? []).filter((label) => label.project === projectKey);
  },
  colorOf(projectKey: string, name: string): string | undefined {
    return this.inProject(projectKey).find((label) => label.name === name)?.color;
  },
  refresh: labels.refresh,
};
