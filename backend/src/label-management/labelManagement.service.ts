import { Inject, Injectable } from '@nestjs/common';
import type { Actor } from '../common/actor.js';
import { DomainError } from '../common/errors.js';
import { DATABASE, type Database } from '../database/database.module.js';
import type {
  CreateLabelDto,
  LabelDto,
  LabelRecord,
  UpdateLabelDto,
} from '../labels/labels.dto.js';
import { LabelsService } from '../labels/labels.service.js';
import type { ProjectRecord } from '../projects/projects.dto.js';
import { ProjectsService } from '../projects/projects.service.js';
import { TicketsService } from '../tickets/tickets.service.js';

/**
 * The list of labels, open to every role, and the changes to it, which only the user makes. It is
 * apart from `labels` because tickets depend on that.
 */
@Injectable()
export class LabelManagementService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly projectsService: ProjectsService,
    private readonly ticketsService: TicketsService,
    private readonly labelsService: LabelsService,
  ) {}

  /** Of one project, or of all the actor has access to. */
  list(actor: Actor, projectKey?: string): LabelDto[] {
    const projects =
      projectKey === undefined
        ? this.projectsService.listRecords(actor)
        : [this.projectsService.findRecord(actor, projectKey)];

    return this.toDtos(projects, this.labelsService.list(projects.map((project) => project.id)));
  }

  create(actor: Actor, input: CreateLabelDto): LabelDto {
    requireUser(actor);

    return this.write(() => {
      const project = this.projectsService.findActiveRecord(actor, input.project);

      return this.toDto(project, this.labelsService.create(project.id, input.name, input.color));
    });
  }

  update(actor: Actor, id: number, input: UpdateLabelDto): LabelDto {
    requireUser(actor);

    return this.write(() => {
      const { project, label } = this.findChangeable(actor, id);

      return this.toDto(project, this.labelsService.update(label, input));
    });
  }

  delete(actor: Actor, id: number): void {
    requireUser(actor);

    this.write(() => {
      this.findChangeable(actor, id);
      this.labelsService.delete(id);
    });
  }

  /** Answers the label that is kept. */
  merge(actor: Actor, id: number, intoId: number): LabelDto {
    requireUser(actor);

    return this.write(() => {
      const from = this.findChangeable(actor, id);
      const into = this.findChangeable(actor, intoId);
      if (id === intoId) {
        throw new DomainError('invalid', 'Choose another label to merge into.');
      }
      if (from.project.id !== into.project.id) {
        throw new DomainError('invalid', 'Only labels of the same project can be merged.');
      }
      this.labelsService.merge(id, intoId);

      return this.toDto(into.project, into.label);
    });
  }

  /** A label of a project the actor can see and that isn't archived. */
  private findChangeable(actor: Actor, id: number) {
    const label = this.labelsService.find(id);
    const owned = this.projectsService.listRecords(actor);
    const found = owned.find((project) => project.id === label?.projectId);
    if (!label || !found) throw new DomainError('not_found', 'There is no such label.');

    return { label, project: this.projectsService.findActiveRecord(actor, found.key) };
  }

  private toDto(project: ProjectRecord, label: LabelRecord): LabelDto {
    const [dto] = this.toDtos([project], [label]);
    if (!dto) throw new Error(`Label ${label.id} is not of the project ${project.key}.`);

    return dto;
  }

  private toDtos(projects: ProjectRecord[], found: LabelRecord[]): LabelDto[] {
    const keys = new Map(projects.map((project) => [project.id, project.key]));
    const counts = this.labelsService.countTickets(
      this.ticketsService.liveIdsInProjects([...keys.keys()]),
    );

    return found.flatMap(({ id, projectId, name, color }) => {
      const project = keys.get(projectId);

      return project ? [{ id, project, name, color, tickets: counts.get(id) ?? 0 }] : [];
    });
  }

  private write<T>(change: () => T): T {
    return this.database.transaction(change, { behavior: 'immediate' });
  }
}

function requireUser({ role }: Actor): void {
  if (role === 'user') return;

  throw new DomainError(
    'forbidden',
    'Only the user defines, renames, merges and deletes labels, in the web page. Ask the user.',
  );
}
