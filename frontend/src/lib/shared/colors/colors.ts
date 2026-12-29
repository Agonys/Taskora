import type { Schemas } from '#lib/shared/api/client.ts';

type Color = {
  label: string;
  text: string;
  background: string;
  /** A tinted chip, and one with only a border. */
  chip: string;
  outline: string;
};

export const COLORS: Record<Schemas['ColorName'], Color> = {
  red: {
    label: 'Red',
    text: 'text-red-400',
    background: 'bg-red-400',
    chip: 'bg-red-400/15 text-red-300',
    outline: 'border-red-400/60',
  },
  orange: {
    label: 'Orange',
    text: 'text-orange-400',
    background: 'bg-orange-400',
    chip: 'bg-orange-400/15 text-orange-300',
    outline: 'border-orange-400/60',
  },
  amber: {
    label: 'Amber',
    text: 'text-amber-300',
    background: 'bg-amber-300',
    chip: 'bg-amber-400/15 text-amber-300',
    outline: 'border-amber-400/60',
  },
  green: {
    label: 'Green',
    text: 'text-emerald-400',
    background: 'bg-emerald-400',
    chip: 'bg-emerald-400/15 text-emerald-300',
    outline: 'border-emerald-400/60',
  },
  teal: {
    label: 'Teal',
    text: 'text-teal-300',
    background: 'bg-teal-300',
    chip: 'bg-teal-400/15 text-teal-300',
    outline: 'border-teal-400/60',
  },
  violet: {
    label: 'Violet',
    text: 'text-violet-400',
    background: 'bg-violet-400',
    chip: 'bg-violet-400/15 text-violet-300',
    outline: 'border-violet-400/60',
  },
  pink: {
    label: 'Pink',
    text: 'text-pink-400',
    background: 'bg-pink-400',
    chip: 'bg-pink-400/15 text-pink-300',
    outline: 'border-pink-400/60',
  },
  gray: {
    label: 'Gray',
    text: 'text-zinc-400',
    background: 'bg-zinc-400',
    chip: 'bg-zinc-400/15 text-zinc-300',
    outline: 'border-zinc-400/60',
  },
};

export function isPresetColor(color: string): color is Schemas['ColorName'] {
  return Object.hasOwn(COLORS, color);
}
