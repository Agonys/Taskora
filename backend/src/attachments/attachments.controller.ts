import {
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  type StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiProduces,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { Actor } from '../common/actor.js';
import { AcceptsToken, ApiController, CurrentActor } from '../common/apiController.js';
import { DomainError } from '../common/errors.js';
import { attachmentSchema, uploadQuerySchema } from './attachments.api.dto.js';
import type { AttachmentDto, UploadOptions } from './attachments.dto.js';
import { AttachmentsService } from './attachments.service.js';
import { DOWNLOAD_HEADERS, toDownload } from './download.js';
import { FileUpload, TooLargeFilter, type UploadedFileDto } from './upload.js';

@ApiController('tickets/:key/attachments')
@AcceptsToken()
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(attachmentSchema) })
  list(@CurrentActor() actor: Actor, @Param('key') key: string): AttachmentDto[] {
    return this.attachmentsService.list(actor, key);
  }

  @Post()
  @UseInterceptors(FileUpload)
  @UseFilters(TooLargeFilter)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiCreatedResponse({ standardSchema: attachmentSchema })
  add(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Query({ schema: uploadQuerySchema }) options: UploadOptions,
    @UploadedFile() file: UploadedFileDto | undefined,
  ): Promise<AttachmentDto> {
    if (!file) throw new DomainError('invalid', 'Send the file as the multipart field "file".');

    return this.attachmentsService.add(actor, key, {
      ...options,
      fileName: file.originalname,
      data: file.buffer,
    });
  }

  @Get(':id')
  @Header('X-Content-Type-Options', DOWNLOAD_HEADERS['X-Content-Type-Options'])
  @Header('Content-Security-Policy', DOWNLOAD_HEADERS['Content-Security-Policy'])
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  download(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Param('id', ParseIntPipe) id: number,
  ): StreamableFile {
    return toDownload(this.attachmentsService.get(actor, key, id));
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  remove(
    @CurrentActor() actor: Actor,
    @Param('key') key: string,
    @Param('id', ParseIntPipe) id: number,
  ): void {
    this.attachmentsService.remove(actor, key, id);
  }
}
