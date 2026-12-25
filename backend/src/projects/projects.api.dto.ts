import { z } from 'zod';
import type { CreateProjectDto, ProjectDto, UpdateProjectDto } from './projects.dto.js';

export const createProjectSchema = z
  .strictObject({ name: z.string(), keyPrefix: z.string() })
  .meta({ id: 'CreateProject' }) satisfies z.ZodType<CreateProjectDto>;

export const updateProjectSchema = z
  .strictObject({ name: z.string().optional(), archived: z.boolean().optional() })
  .meta({ id: 'UpdateProject' }) satisfies z.ZodType<UpdateProjectDto>;

export const projectSchema = z
  .strictObject({ key: z.string(), name: z.string(), archived: z.boolean() })
  .meta({ id: 'Project' }) satisfies z.ZodType<ProjectDto>;
