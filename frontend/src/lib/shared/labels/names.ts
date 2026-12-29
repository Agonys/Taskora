/** As the server compares label names: the case of no letter counts. */
export function isSameName(one: string, other: string): boolean {
  return one.toUpperCase() === other.toUpperCase();
}
