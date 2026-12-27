import { requireLogin } from '#lib/features/auth/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ url }) => {
  await requireLogin(url);

  return { request: url.search.slice(1) };
};
