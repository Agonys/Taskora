import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { FileTokensService } from './fileTokens.service.js';
import { TokensService } from './tokens.service.js';
import { TokensController } from './tokens.controller.js';

@Module({
  imports: [ProjectsModule],
  controllers: [TokensController],
  providers: [TokensService, FileTokensService],
  exports: [TokensService, FileTokensService],
})
export class TokensModule {}
