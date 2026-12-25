import type { Component } from 'svelte';

/** The Lucide icon of that name, or nothing if there is none or it couldn't be loaded. */
export async function loadLucideIcon(name: string): Promise<Component | undefined> {
  try {
    const { findIcon } = await import('./lucideIcons.ts');

    return await findIcon(name);
  } catch {
    return undefined;
  }
}

/** A name as lucide.dev writes it, from what was typed. */
export function toLucideName(typed: string): string {
  return typed
    .trim()
    .toLowerCase()
    .replace(/^lucide:/, '')
    .replace(/[\s_]+/g, '-');
}
