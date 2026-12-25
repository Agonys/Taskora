import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { loadUser } from '#lib/features/auth/index.ts';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ url }) => {
  const user = await loadUser();
  if (!user) redirect(307, `${resolve('/login')}?next=${encodeURIComponent(url.pathname)}`);

  return { user };
};
