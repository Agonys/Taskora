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
import {
  AcceptsFileToken,
  AcceptsToken,
  ApiController,
  CurrentActor,
} from '../common/apiController.js';
import { DomainError } from '../common/errors.js';
import {
  fileUpload,
  tooLargeFilter,
  UNTRUSTED_HEADERS,
  type UploadedFileDto,
} from '../common/upload.js';
import { attachmentSchema, uploadQuerySchema } from './attachments.api.dto.js';
import type { AttachmentDto, UploadOptions } from './attachments.dto.js';
import { AttachmentsService } from './attachments.service.js';
import { toDownload } from './download.js';
import { formatBytes, LARGEST_MAX_FILE_BYTES } from './uploadLimits.dto.js';

// The project's own limit, usually lower, is checked by the service. This one stops a file from
// filling the memory while it is read.
const TOO_LARGE_MESSAGE =
  `The file is over the largest file size any project can be given, ` +
  `${formatBytes(LARGEST_MAX_FILE_BYTES)}.`;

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
  @AcceptsFileToken()
  @UseInterceptors(fileUpload(LARGEST_MAX_FILE_BYTES))
  @UseFilters(tooLargeFilter(TOO_LARGE_MESSAGE))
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
  @AcceptsFileToken()
  @Header('X-Content-Type-Options', UNTRUSTED_HEADERS['X-Content-Type-Options'])
  @Header('Content-Security-Policy', UNTRUSTED_HEADERS['Content-Security-Policy'])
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
