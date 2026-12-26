/**
 * The project key prefixes that appear in front of a number, as in `TA-12` or `/tickets/ta-12`.
 * More than will become badges, such as `UTF` from `UTF-8`: only real projects are looked up.
 */
export function referencedPrefixes(texts: string[]): string[] {
  const found = texts.join(' ').matchAll(/(?<![a-z0-9])[a-z][a-z0-9]{0,9}(?=-\d)/gi);

  return [...new Set([...found].map(([prefix]) => prefix.toUpperCase()))].sort();
}
