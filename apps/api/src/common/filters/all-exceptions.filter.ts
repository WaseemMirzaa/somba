import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { ErrorEnvelope } from '@somba/contracts';
import { AppError } from '../../utils/errors';

/**
 * Global exception filter that maps all thrown errors to the standard error envelope:
 *   { ok: false, error: { code, fields?, requestId } }
 *
 * Mapping rules (§7.9):
 *   AppError               → its own code + httpStatus
 *   UnauthorizedException  → AUTH.REFRESH_INVALID, 401
 *   ForbiddenException     → RBAC.FORBIDDEN, 403
 *   ThrottlerException     → RATE_LIMITED, 429
 *   NotFoundException      → NOT_FOUND, 404
 *   Any other              → INTERNAL, 500 (stack logged, message never leaked)
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const requestId: string = request.context?.requestId ?? 'unknown';

    let statusCode: number;
    let code: string;
    let fields: Record<string, string> | undefined;

    if (exception instanceof AppError) {
      statusCode = exception.httpStatus;
      code = exception.code;
      fields = exception.fields;
    } else if (exception instanceof UnauthorizedException) {
      statusCode = 401;
      code = 'AUTH.REFRESH_INVALID';
    } else if (exception instanceof ForbiddenException) {
      statusCode = 403;
      code = 'RBAC.FORBIDDEN';
    } else if (exception instanceof ThrottlerException) {
      statusCode = 429;
      code = 'RATE_LIMITED';
    } else if (exception instanceof NotFoundException) {
      statusCode = 404;
      code = 'NOT_FOUND';
    } else if (exception instanceof HttpException) {
      // Catch-all for other NestJS HTTP exceptions — treat as internal unless it's a known one
      statusCode = exception.getStatus();
      code = 'INTERNAL';
      this.logger.error(
        `Unhandled HttpException [${statusCode}]: ${exception.message}`,
        exception.stack,
      );
    } else {
      statusCode = 500;
      code = 'INTERNAL';
      if (exception instanceof Error) {
        this.logger.error(`Unhandled exception: ${exception.message}`, exception.stack);
      } else {
        this.logger.error('Unknown exception', String(exception));
      }
    }

    const body: ErrorEnvelope = {
      ok: false,
      error: {
        code,
        ...(fields ? { fields } : {}),
        requestId,
      },
    };

    response.status(statusCode).json(body);
  }
}
