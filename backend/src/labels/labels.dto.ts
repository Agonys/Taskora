import type { ColorName } from '../common/colors.js';

/** A new label gets one of these in turn. */
export const NEW_LABEL_COLORS = [
  'violet',
  'teal',
  'green',
  'red',
  'amber',
  'orange',
  'pink',
] as const satisfies readonly ColorName[];

export interface LabelRecord {
  id: number;
  projectId: number;
  name: string;
  /** A `ColorName` or one's own, such as `#38bdf8`. */
  color: string;
}

export interface CreateLabelDto {
  /** The project's key prefix. */
  project: string;
  name: string;
  /** Picked for the label when left out. */
  color?: string;
}

export interface UpdateLabelDto {
  name?: string;
  color?: string;
}

export interface LabelDto {
  id: number;
  /** The project's key prefix. */
  project: string;
  name: string;
  color: string;
  /** How many tickets use it, leaving out trashed ones. */
  tickets: number;
}

/** Ignores the case of any letter, like the text search. */
export function isSameName(one: string, other: string): boolean {
  return one.toUpperCase() === other.toUpperCase();
}

/**
 * The one of these that is meant by `wanted`: written the same, or else the same but for case. Both
 * can exist, for labels made before names ignored case.
 */
export function findByName<T extends { name: string }>(labels: T[], wanted: string): T | undefined {
  return (
    labels.find((label) => label.name === wanted) ??
    labels.find((label) => isSameName(label.name, wanted))
  );
}
