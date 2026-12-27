import { Module } from '@nestjs/common';
import { TokensModule } from '../tokens/tokens.module.js';
import { AuthorizationService } from './authorization.service.js';
import { fetchDocument } from './clientDocument.js';
import { ClientsService, FETCH_DOCUMENT } from './clients.service.js';
import { ConnectionsController } from './connections.controller.js';
import { OAuthController } from './oauth.controller.js';
import { OAuthMetadataController } from './oauthMetadata.controller.js';
import { OAuthTokensService } from './oauthTokens.service.js';

/** Lets an agent connect by signing in: see "Signing in" in docs/spec.md. */
@Module({
  imports: [TokensModule],
  controllers: [ConnectionsController, OAuthController, OAuthMetadataController],
  providers: [
    AuthorizationService,
    ClientsService,
    OAuthTokensService,
    { provide: FETCH_DOCUMENT, useValue: fetchDocument },
  ],
  exports: [OAuthTokensService],
})
export class OAuthModule {}
