import type { ServerResponse } from 'node:http';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  UnauthorizedException,
} from '@nestjs/common';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { type AuthInfo, createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { CommentsService } from '../comments/comments.service.js';
import { readBearerToken } from '../common/bearerToken.js';
import { ALLOW_IMPORT } from '../common/importSwitch.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { TicketViewsService } from '../ticket-views/ticket-views.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { FileTokensService } from '../tokens/fileTokens.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import { registerAttachmentTools } from './attachmentTools.js';
import { registerCommentTools } from './commentTools.js';
import { registerImportTools } from './importTools.js';
import type { McpRequestDto } from './mcp.dto.js';
import { registerProjectTools } from './projectTools.js';
import { registerTicketTools } from './ticketTools.js';

/** The MCP endpoint. It keeps no session: every request brings its token. */
@Injectable()
export class McpService implements OnModuleDestroy {
  private readonly logger = new Logger(McpService.name);

  private readonly handler = createMcpHandler(
    ({ authInfo }) =>
      this.createServer(authInfo?.token ?? '', String(authInfo?.extra?.['baseUrl'])),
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
    private readonly fileTokensService: FileTokensService,
    private readonly projectsService: ProjectsService,
    private readonly ticketViewsService: TicketViewsService,
    private readonly ticketsService: TicketsService,
    private readonly commentsService: CommentsService,
    private readonly relationsService: RelationsService,
    private readonly attachmentsService: AttachmentsService,
  ) {}

  async handle(request: McpRequestDto, response: ServerResponse): Promise<void> {
    const token = readBearerToken(request);
    // Checked here as well, so that a refusal is a plain 401 before any MCP is spoken.
    if (!this.tokensService.authenticate(token)) {
      response.setHeader('WWW-Authenticate', 'Bearer');
      throw unauthorized();
    }

    // The address the agent reached us by, which the origin check has made sure is local. File
    // transfers go over HTTP to the same one.
    const extra = { baseUrl: `http://${request.headers.host ?? ''}` };
    const auth: AuthInfo = { token, clientId: 'taskora', scopes: [], extra };
    await this.nodeHandler(Object.assign(request, { auth }), response, request.body);
  }

  async onModuleDestroy(): Promise<void> {
    await this.handler.close();
  }

  // Every role is offered every tool; the services refuse what a worker may not do, and say why.
  // The import tools are the exception: they exist only for the orchestrator, while switched on.
  private createServer(token: string, baseUrl: string): McpServer {
    const authenticate = () => this.tokensService.authenticate(token);
    const actor = authenticate();
    if (!actor) throw unauthorized();

    const server = new McpServer({ name: 'taskora', version: '1.0.0' });
    registerProjectTools(server, actor, this.projectsService);
    registerTicketTools(server, actor, {
      ticketViewsService: this.ticketViewsService,
      ticketsService: this.ticketsService,
      commentsService: this.commentsService,
      relationsService: this.relationsService,
    });
    registerCommentTools(server, actor, this.commentsService);
    registerAttachmentTools(server, actor, {
      attachmentsService: this.attachmentsService,
      baseUrl,
      allowImport: this.allowImport,
      createFileToken: (ticketKey) => this.fileTokensService.create(ticketKey, authenticate),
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

function unauthorized(): UnauthorizedException {
  return new UnauthorizedException(
    'Send a valid token as "Authorization: Bearer <token>". The user creates tokens in the web page.',
  );
}
