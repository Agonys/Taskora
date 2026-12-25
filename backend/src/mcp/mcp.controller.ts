import type { ServerResponse } from 'node:http';
import { All, Controller, Req, Res } from '@nestjs/common';
import type { McpRequestDto } from './mcp.dto.js';
import { McpService } from './mcp.service.js';

@Controller('mcp')
export class McpController {
  constructor(private readonly mcpService: McpService) {}

  @All()
  async handle(@Req() request: McpRequestDto, @Res() response: ServerResponse): Promise<void> {
    await this.mcpService.handle(request, response);
  }
}
