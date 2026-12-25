import BookOpen from '@lucide/svelte/icons/book-open';
import Bug from '@lucide/svelte/icons/bug';
import Code from '@lucide/svelte/icons/code';
import Database from '@lucide/svelte/icons/database';
import FlaskConical from '@lucide/svelte/icons/flask-conical';
import Globe from '@lucide/svelte/icons/globe';
import Package from '@lucide/svelte/icons/package';
import Rocket from '@lucide/svelte/icons/rocket';
import Server from '@lucide/svelte/icons/server';
import Smartphone from '@lucide/svelte/icons/smartphone';
import Star from '@lucide/svelte/icons/star';
import Wrench from '@lucide/svelte/icons/wrench';
import type { Schemas } from '#lib/shared/api/client.ts';

type Color = { label: string; text: string; background: string };
type Icon = { label: string; icon: typeof Bug };

export const DEFAULT_COLOR: Color = {
  label: 'Default',
  text: 'text-primary',
  background: 'bg-primary',
};

export const COLORS: Record<Schemas['ProjectColor'], Color> = {
  red: { label: 'Red', text: 'text-red-400', background: 'bg-red-400' },
  orange: { label: 'Orange', text: 'text-orange-400', background: 'bg-orange-400' },
  amber: { label: 'Amber', text: 'text-amber-300', background: 'bg-amber-300' },
  green: { label: 'Green', text: 'text-emerald-400', background: 'bg-emerald-400' },
  teal: { label: 'Teal', text: 'text-teal-300', background: 'bg-teal-300' },
  violet: { label: 'Violet', text: 'text-violet-400', background: 'bg-violet-400' },
  pink: { label: 'Pink', text: 'text-pink-400', background: 'bg-pink-400' },
  gray: { label: 'Gray', text: 'text-zinc-400', background: 'bg-zinc-400' },
};

export const ICONS: Record<Schemas['ProjectIcon'], Icon> = {
  rocket: { label: 'Rocket', icon: Rocket },
  bug: { label: 'Bug', icon: Bug },
  code: { label: 'Code', icon: Code },
  globe: { label: 'Globe', icon: Globe },
  server: { label: 'Server', icon: Server },
  database: { label: 'Database', icon: Database },
  smartphone: { label: 'Phone', icon: Smartphone },
  book: { label: 'Book', icon: BookOpen },
  wrench: { label: 'Wrench', icon: Wrench },
  flask: { label: 'Flask', icon: FlaskConical },
  package: { label: 'Package', icon: Package },
  star: { label: 'Star', icon: Star },
};

export const LUCIDE_PREFIX = 'lucide:';
/** The server's limit, checked here too so that a large file isn't sent for nothing. */
export const MAX_ICON_BYTES = 256 * 1024;

export function isPresetColor(color: string): color is Schemas['ProjectColor'] {
  return Object.hasOwn(COLORS, color);
}

export function isPresetIcon(icon: string): icon is Schemas['ProjectIcon'] {
  return Object.hasOwn(ICONS, icon);
}
