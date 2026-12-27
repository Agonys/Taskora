import { loadSetupState } from '#lib/features/auth/index.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async () => ({ setup: await loadSetupState() });
