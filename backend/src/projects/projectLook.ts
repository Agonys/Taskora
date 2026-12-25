import { DomainError } from '../common/errors.js';
import { isVisibleOnDark } from './contrast.js';
import {
  HEX_COLOR,
  IMAGE_ICON,
  LONGEST_ICON,
  LUCIDE_ICON,
  PROJECT_COLORS,
  PROJECT_ICONS,
} from './projects.dto.js';

/** A built-in color, or one's own in lower case. */
export function requireColor(color: string): string {
  if ((PROJECT_COLORS as readonly string[]).includes(color)) return color;
  if (!HEX_COLOR.test(color)) {
    throw new DomainError(
      'invalid',
      `Use one of ${PROJECT_COLORS.join(', ')} as color, or give one such as #38bdf8.`,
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

/**
 * Only the web page has the Lucide icons, so it checks that the name exists. One that doesn't shows
 * as the square.
 */
export function requireIcon(icon: string): string {
  if ((PROJECT_ICONS as readonly string[]).includes(icon) || icon === IMAGE_ICON) return icon;
  if (icon.length <= LONGEST_ICON && LUCIDE_ICON.test(icon)) return icon;

  throw new DomainError(
    'invalid',
    `Use one of ${PROJECT_ICONS.join(', ')} as icon, or a Lucide one such as lucide:anchor.`,
  );
}
