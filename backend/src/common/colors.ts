import { isVisibleOnDark } from './contrast.js';
import { DomainError } from './errors.js';

/** The colors a project or a label can be given. The web page decides what each looks like. */
export const COLOR_NAMES = [
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'violet',
  'pink',
  'gray',
] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

/** A color of one's own is written as `#38bdf8`. */
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** A built-in color, or one's own in lower case. */
export function requireColor(color: string): string {
  if ((COLOR_NAMES as readonly string[]).includes(color)) return color;
  if (!HEX_COLOR.test(color)) {
    throw new DomainError(
      'invalid',
      `Use one of ${COLOR_NAMES.join(', ')} as color, or give one such as #38bdf8.`,
    );
  }

  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) =>
    Number.parseInt(color.slice(start, start + 2), 16),
  );
  if (!isVisibleOnDark(red, green, blue)) {
    throw new DomainError('invalid', `${color} is too dark to see here. Choose a lighter color.`);
  }

  return color.toLowerCase();
}
