import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  UnauthorizedException,
} from '@nestjs/common';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { type AuthInfo, createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { CommentsService } from '../comments/comments.service.js';
import type { Actor } from '../common/actor.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { TicketViewsService } from '../ticket-views/ticket-views.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import { registerImportTools } from './importTools.js';
import type { McpRequestDto } from './mcp.dto.js';
import { registerProjectTools } from './projectTools.js';
import { registerTicketTools } from './ticketTools.js';

export const ALLOW_IMPORT = Symbol('ALLOW_IMPORT');

/** The MCP endpoint. It keeps no session: every request brings its token. */
@Injectable()
export class McpService implements OnModuleDestroy {
  private readonly logger = new Logger(McpService.name);

  private readonly handler = createMcpHandler(
    ({ authInfo }) => this.createServer(this.requireActor(authInfo?.token)),
    {
      onerror: (error) => {
        this.logger.warn(error.message);
      },
    },
  );

  private readonly nodeHandler = toNodeHandler(this.handler);

  constructor(
    @Inject(ALLOW_IMPORT) private readonly allowImport: boolean,
    private readonly tokensService: TokensService,
    private readonly projectsService: ProjectsService,
    private readonly ticketViewsService: TicketViewsService,
    private readonly ticketsService: TicketsService,
    private readonly commentsService: CommentsService,
    private readonly relationsService: RelationsService,
  ) {}

  async handle(request: McpRequestDto, response: ServerResponse): Promise<void> {
    const token = readBearerToken(request);
    // Checked here as well, so that a refusal is a plain 401 before any MCP is spoken.
    if (!this.tokensService.authenticate(token)) {
      response.setHeader('WWW-Authenticate', 'Bearer');
      throw unauthorized();
    }

    const auth: AuthInfo = { token, clientId: 'taskora', scopes: [] };
    await this.nodeHandler(Object.assign(request, { auth }), response, request.body);
  }

  async onModuleDestroy(): Promise<void> {
    await this.handler.close();
  }

  private requireActor(token: string | undefined): Actor {
    const actor = this.tokensService.authenticate(token ?? '');
    if (!actor) throw unauthorized();

    return actor;
  }

  // Every role is offered every tool; the services refuse what a worker may not do, and say why.
  // The import tools are the exception: they exist only for the orchestrator, while switched on.
  private createServer(actor: Actor): McpServer {
    const server = new McpServer({ name: 'taskora', version: '1.0.0' });
    registerProjectTools(server, actor, this.projectsService);
    registerTicketTools(server, actor, {
      ticketViewsService: this.ticketViewsService,
      ticketsService: this.ticketsService,
      commentsService: this.commentsService,
      relationsService: this.relationsService,
    });
    if (this.allowImport && actor.role === 'orchestrator') {
      registerImportTools(server, actor, {
        ticketsService: this.ticketsService,
        commentsService: this.commentsService,
      });
    }

    return server;
  }
}

function readBearerToken({ headers }: IncomingMessage): string {
  return /^Bearer +(\S+)$/i.exec(headers.authorization ?? '')?.[1] ?? '';
}

function unauthorized(): UnauthorizedException {
  return new UnauthorizedException(
    'Send a valid token as "Authorization: Bearer <token>". The user creates tokens in the web page.',
  );
}
