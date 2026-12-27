import type { Schemas } from '#lib/shared/api/client.ts';

/** Where a new choice starts: with nothing, so that access is never given by accident. */
export const NO_ACCESS: Schemas['ProjectAccess'] = { allProjects: false, projects: [] };

/** Whether the choice gives access to something, without which it can't be saved. */
export function isChosen({ allProjects, projects }: Schemas['ProjectAccess']): boolean {
  return allProjects || projects.length > 0;
}

export function describeAccess({ allProjects, projects }: Schemas['ProjectAccess']): string {
  return allProjects ? 'All projects' : projects.join(', ');
}
