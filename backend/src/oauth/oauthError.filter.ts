import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus } from '@nestjs/common';
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import type { Response } from 'express';
import { DomainError } from '../common/errors.js';

/** Answers clients with the error format of OAuth. A `DomainError` is a request that lacks a field. */
@Catch(OAuthError, DomainError)
export class OAuthErrorFilter implements ExceptionFilter<OAuthError | DomainError> {
  catch(error: OAuthError | DomainError, host: ArgumentsHost): void {
    const code = error instanceof OAuthError ? error.code : OAuthErrorCode.InvalidRequest;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.BAD_REQUEST)
      .json({ error: code, error_description: error.message });
  }
}
