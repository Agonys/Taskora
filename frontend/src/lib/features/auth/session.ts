import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';

/** The logged-in user, or `null`. */
async function loadUser(): Promise<Schemas['User'] | null> {
  const { data, response } = await api.GET('/api/auth/me');
  if (response.status === 401) return null;
  if (!data) throw new Error(`The server answered ${response.status}.`);

  return data;
}

/** The logged-in user. Others are sent to the login, which leads back to `url`. */
export async function requireLogin(url: URL): Promise<Schemas['User']> {
  const user = await loadUser();
  if (user) return user;

  redirect(307, `${resolve('/login')}?next=${encodeURIComponent(url.pathname + url.search)}`);
}

export async function loadSetupState(): Promise<Schemas['SetupState']> {
  return unwrap(api.GET('/api/auth/setup'));
}

/** Sets the first password, which also logs in. */
export async function setUp(setup: Schemas['Setup']): Promise<void> {
  await unwrap(api.POST('/api/auth/setup', { body: setup }));
}

export async function logIn(credentials: Schemas['Login']): Promise<void> {
  await unwrap(api.POST('/api/auth/login', { body: credentials }));
}

export async function logOut(): Promise<void> {
  await unwrap(api.POST('/api/auth/logout'));
}

export async function changePassword(passwords: Schemas['ChangePassword']): Promise<void> {
  await unwrap(api.PUT('/api/auth/password', { body: passwords }));
}
