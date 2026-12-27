import { requireLogin } from '#lib/features/auth/index.ts';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ url }) => ({ user: await requireLogin(url) });
