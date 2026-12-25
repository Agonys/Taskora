import { Body, Param, Post } from '@nestjs/common';
import { ApiCreatedResponse } from '@nestjs/swagger';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { commentSchema, createCommentSchema } from './comments.api.dto.js';
import type { CommentDto, CreateCommentDto } from './comments.dto.js';
import { CommentsService } from './comments.service.js';

@ApiController('tickets/:key/comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  @ApiCreatedResponse({ standardSchema: commentSchema })
  add(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Body({ schema: createCommentSchema }) body: CreateCommentDto,
  ): CommentDto {
    return this.commentsService.add(actor, key, body);
  }
}
