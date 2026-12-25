import Columns3 from '@lucide/svelte/icons/columns-3';
import FolderKanban from '@lucide/svelte/icons/folder-kanban';
import Inbox from '@lucide/svelte/icons/inbox';
import KeyRound from '@lucide/svelte/icons/key-round';
import List from '@lucide/svelte/icons/list';

export const projectLinks = [
  { route: '/board', label: 'Board', icon: Columns3 },
  { route: '/list', label: 'List', icon: List },
  { route: '/waiting', label: 'Waiting on you', icon: Inbox },
] as const;

export const settingsLinks = [
  { route: '/projects', label: 'Projects', icon: FolderKanban },
  { route: '/tokens', label: 'Tokens', icon: KeyRound },
] as const;

export type NavigationLink = (typeof projectLinks)[number] | (typeof settingsLinks)[number];
