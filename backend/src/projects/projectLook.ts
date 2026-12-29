import { DomainError } from '../common/errors.js';
import { IMAGE_ICON, LONGEST_ICON, LUCIDE_ICON, PROJECT_ICONS } from './projects.dto.js';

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
