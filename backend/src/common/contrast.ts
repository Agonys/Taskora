// The lightest background a mark is shown on: a highlighted menu entry, `--accent` in `app.css`.
const LIGHTEST_BACKGROUND = luminance(0x15, 0x26, 0x2f);
// What WCAG asks of graphics.
const LEAST_CONTRAST = 3;

/** Whether a color can be seen on the dark page. */
export function isVisibleOnDark(red: number, green: number, blue: number): boolean {
  const contrast = (luminance(red, green, blue) + 0.05) / (LIGHTEST_BACKGROUND + 0.05);

  return contrast >= LEAST_CONTRAST;
}

/** The relative luminance of an sRGB color, as WCAG defines it. */
function luminance(red: number, green: number, blue: number): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function linear(channel: number): number {
  const value = channel / 255;

  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
