/** The colors and icons a project can be given. The web page decides what each looks like. */
export const PROJECT_COLORS = [
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'violet',
  'pink',
  'gray',
] as const;
export const PROJECT_ICONS = [
  'rocket',
  'bug',
  'code',
  'globe',
  'server',
  'database',
  'smartphone',
  'book',
  'wrench',
  'flask',
  'package',
  'star',
] as const;

export type ProjectColor = (typeof PROJECT_COLORS)[number];
export type ProjectIcon = (typeof PROJECT_ICONS)[number];

/** A color of one's own is written as `#38bdf8`, a Lucide icon as `lucide:rocket`. */
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;
export const LUCIDE_ICON = /^lucide:[a-z0-9]+(-[a-z0-9]+)*$/;
export const LONGEST_ICON = 64;
/** The icon is the uploaded image. */
export const IMAGE_ICON = 'image';
export const MAX_ICON_BYTES = 256 * 1024;
export const ICON_TOO_LARGE_MESSAGE = 'The image is over the limit of 256 KB.';

export interface IconImageDto {
  /** Changes with every upload, so a browser may keep the image. */
  url: string;
  /** The image is too dark for the page, so it is shown as a shape in the project's color. */
  tinted: boolean;
}

export interface CreateProjectDto {
  name: string;
  keyPrefix: string;
  /** As in `UpdateProjectDto`. */
  color?: string;
}

/** The key prefix never changes, so it isn't here. */
export interface UpdateProjectDto {
  name?: string;
  archived?: boolean;
  /** A `ProjectColor` or one's own. `null` goes back to the default. */
  color?: string | null;
  /** A `ProjectIcon`, a Lucide one or `image`. `null` goes back to the square. */
  icon?: string | null;
}

export interface ProjectDto {
  key: string;
  name: string;
  archived: boolean;
  color: string | null;
  icon: string | null;
  /** The uploaded image, kept while another icon is chosen. */
  iconImage: IconImageDto | null;
}

/** For other services, which refer to projects by id. */
export interface ProjectRecord extends ProjectDto {
  id: number;
}
