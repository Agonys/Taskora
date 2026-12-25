import { z } from 'zod';
import {
  type CreateProjectDto,
  HEX_COLOR,
  IMAGE_ICON,
  LONGEST_ICON,
  LUCIDE_ICON,
  PROJECT_COLORS,
  PROJECT_ICONS,
  type ProjectDto,
  type UpdateProjectDto,
} from './projects.dto.js';

const colorSchema = z.union([
  z.enum(PROJECT_COLORS).meta({ id: 'ProjectColor' }),
  z.string().regex(HEX_COLOR),
]);
const iconSchema = z.union([
  z.enum(PROJECT_ICONS).meta({ id: 'ProjectIcon' }),
  z.literal(IMAGE_ICON),
  z.string().max(LONGEST_ICON).regex(LUCIDE_ICON),
]);

export const createProjectSchema = z
  .strictObject({ name: z.string(), keyPrefix: z.string() })
  .meta({ id: 'CreateProject' }) satisfies z.ZodType<CreateProjectDto>;

export const updateProjectSchema = z
  .strictObject({
    name: z.string().optional(),
    archived: z.boolean().optional(),
    color: colorSchema.nullable().optional(),
    icon: iconSchema.nullable().optional(),
  })
  .meta({ id: 'UpdateProject' }) satisfies z.ZodType<UpdateProjectDto>;

export const projectSchema = z
  .strictObject({
    key: z.string(),
    name: z.string(),
    archived: z.boolean(),
    color: colorSchema.nullable(),
    icon: iconSchema.nullable(),
    iconImage: z.strictObject({ url: z.string(), tinted: z.boolean() }).nullable(),
  })
  .meta({ id: 'Project' }) satisfies z.ZodType<ProjectDto>;
