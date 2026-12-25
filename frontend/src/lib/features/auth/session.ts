import { api, unwrap, type Schemas } from '#lib/shared/api/client.ts';

/** The logged-in user, or `null`. */
export async function loadUser(): Promise<Schemas['User'] | null> {
  const { data, response } = await api.GET('/api/auth/me');
  if (response.status === 401) return null;
  if (!data) throw new Error(`The server answered ${response.status}.`);

  return data;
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
