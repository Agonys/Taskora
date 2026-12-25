export interface CreateProjectDto {
  name: string;
  keyPrefix: string;
}

/** The key prefix never changes, so it isn't here. */
export interface UpdateProjectDto {
  name?: string;
  archived?: boolean;
}

export interface ProjectDto {
  key: string;
  name: string;
  archived: boolean;
}

/** For other services, which refer to projects by id. */
export interface ProjectRecord extends ProjectDto {
  id: number;
}
