import type { Component } from 'svelte';

// One chunk per icon, so only the ones used are loaded. The query keeps these apart from the icons
// the page imports itself, which would otherwise be split into a request each. The list of names is
// large too, so this file is only imported through `lucide.ts`, when a Lucide name is at hand.
const ICONS = import.meta.glob<Component>('/node_modules/@lucide/svelte/dist/icons/*.svelte', {
  query: '?byName',
  import: 'default',
});

export async function findIcon(name: string): Promise<Component | undefined> {
  return ICONS[`/node_modules/@lucide/svelte/dist/icons/${name}.svelte`]?.();
}
