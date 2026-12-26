import { Body, Delete, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import type { Actor } from '../common/actor.js';
import { ApiController, CurrentActor } from '../common/apiController.js';
import { commentSchema, createCommentSchema, updateCommentSchema } from './comments.api.dto.js';
import type { CommentDto, CreateCommentDto, UpdateCommentDto } from './comments.dto.js';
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

  @Patch(':id')
  @ApiOkResponse({ standardSchema: commentSchema })
  edit(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: updateCommentSchema }) { body }: UpdateCommentDto,
  ): CommentDto {
    return this.commentsService.edit(actor, key, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  remove(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Param('id', ParseIntPipe) id: number,
  ): void {
    this.commentsService.delete(actor, key, id);
  }
}
