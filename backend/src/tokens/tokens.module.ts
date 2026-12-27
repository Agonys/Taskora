import { Module } from '@nestjs/common';
import { FileTokensService } from './fileTokens.service.js';
import { TokensService } from './tokens.service.js';
import { TokensController } from './tokens.controller.js';

@Module({
  controllers: [TokensController],
  providers: [TokensService, FileTokensService],
  exports: [TokensService, FileTokensService],
})
export class TokensModule {}
