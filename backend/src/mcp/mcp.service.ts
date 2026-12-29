import type { ServerResponse } from 'node:http';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  UnauthorizedException,
} from '@nestjs/common';
import { toNodeHandler } from '@modelcontextprotocol/node';
import {
  type AuthInfo,
  createMcpHandler,
  getOAuthProtectedResourceMetadataUrl,
  McpServer,
} from '@modelcontextprotocol/server';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { CommentsService } from '../comments/comments.service.js';
import { readBearerToken } from '../common/bearerToken.js';
import type { Actor } from '../common/actor.js';
import { readBaseUrl } from '../common/baseUrl.js';
import { ALLOW_IMPORT } from '../common/importSwitch.js';
import { LabelManagementService } from '../label-management/labelManagement.service.js';
import { OAuthTokensService } from '../oauth/oauthTokens.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { RelationsService } from '../relations/relations.service.js';
import { TicketViewsService } from '../ticket-views/ticket-views.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import { FileTokensService } from '../tokens/fileTokens.service.js';
import { TokensService } from '../tokens/tokens.service.js';
import { registerAttachmentTools } from './attachmentTools.js';
import { registerCommentTools } from './commentTools.js';
import { registerImportTools } from './importTools.js';
import { registerLabelTools } from './labelTools.js';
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
    private readonly oauthTokensService: OAuthTokensService,
    private readonly fileTokensService: FileTokensService,
    private readonly projectsService: ProjectsService,
    private readonly labelManagementService: LabelManagementService,
    private readonly ticketViewsService: TicketViewsService,
    private readonly ticketsService: TicketsService,
    private readonly commentsService: CommentsService,
    private readonly relationsService: RelationsService,
    private readonly attachmentsService: AttachmentsService,
  ) {}

  async handle(request: McpRequestDto, response: ServerResponse): Promise<void> {
    const token = readBearerToken(request);
    // Checked here as well, so that a refusal is a plain 401 before any MCP is spoken.
    if (!this.authenticate(token)) {
      response.setHeader('WWW-Authenticate', challenge(token, readBaseUrl(request)));
      throw unauthorized();
    }

    // File transfers go over HTTP to the address the agent reached us by.
    const extra = { baseUrl: readBaseUrl(request) };
    const auth: AuthInfo = { token, clientId: 'taskora', scopes: [], extra };
    await this.nodeHandler(Object.assign(request, { auth }), response, request.body);
  }

  async onModuleDestroy(): Promise<void> {
    await this.handler.close();
  }

  /** An agent brings the token the user gave it, or the access token it got by signing in. */
  private authenticate(token: string): Actor | null {
    return this.tokensService.authenticate(token) ?? this.oauthTokensService.authenticate(token);
  }

  // Every role is offered every tool; the services refuse what a worker may not do, and say why.
  // The import tools are the exception: they exist only for the orchestrator, while switched on.
  private createServer(token: string, baseUrl: string): McpServer {
    const actor = this.authenticate(token);
    if (!actor?.tokenId) throw unauthorized();

    // Not by `token`: an access token can run out before the file token does.
    const { tokenId } = actor;
    const findAgent = () => this.tokensService.findActor(tokenId);

    const server = new McpServer({ name: 'taskora', version: '1.0.0' });
    registerProjectTools(server, actor, this.projectsService);
    registerLabelTools(server, actor, this.labelManagementService);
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
      createFileToken: (ticketKey) => this.fileTokensService.create(ticketKey, findAgent),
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

/** Tells a client that can sign in where to find out how. */
function challenge(token: string, baseUrl: string): string {
  const metadataUrl = getOAuthProtectedResourceMetadataUrl(new URL('/mcp', baseUrl));
  const error = token ? 'error="invalid_token", ' : '';

  return `Bearer ${error}resource_metadata="${metadataUrl}"`;
}

function unauthorized(): UnauthorizedException {
  return new UnauthorizedException(
    'Send a valid token as "Authorization: Bearer <token>", or sign in. The user creates tokens in the web page.',
  );
}
