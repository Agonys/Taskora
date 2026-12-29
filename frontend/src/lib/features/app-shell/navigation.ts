import Columns3 from '@lucide/svelte/icons/columns-3';
import FolderKanban from '@lucide/svelte/icons/folder-kanban';
import Inbox from '@lucide/svelte/icons/inbox';
import KeyRound from '@lucide/svelte/icons/key-round';
import List from '@lucide/svelte/icons/list';
import Tags from '@lucide/svelte/icons/tags';

export const projectLinks = [
  { route: '/(app)/(tickets)/board', label: 'Board', icon: Columns3 },
  { route: '/(app)/(tickets)/list', label: 'List', icon: List },
  { route: '/(app)/(tickets)/waiting', label: 'Waiting on you', icon: Inbox },
  { route: '/(app)/labels', label: 'Labels', icon: Tags },
] as const;

export const settingsLinks = [
  { route: '/(app)/projects', label: 'Projects', icon: FolderKanban },
  { route: '/(app)/tokens', label: 'Tokens', icon: KeyRound },
] as const;

export type NavigationLink = (typeof projectLinks)[number] | (typeof settingsLinks)[number];
