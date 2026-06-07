import type { ErrorCode } from '@somba/contracts';

/**
 * Application-level error carrying an ErrorCode, HTTP status, and optional field errors.
 * Propagates through the service layer and is caught by AllExceptionsFilter.
 */
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly httpStatus: number,
    public readonly fields?: Record<string, string>,
  ) {
    super(code);
    this.name = 'AppError';
  }
}

/** 404 Not Found */
export function notFound(code: ErrorCode): AppError {
  return new AppError(code, 404);
}

/** 403 Forbidden */
export function forbidden(): AppError {
  return new AppError('RBAC.FORBIDDEN', 403);
}

/** 409 Conflict */
export function conflict(code: ErrorCode): AppError {
  return new AppError(code, 409);
}

/** 422 Validation failed with field errors */
export function validation(fields: Record<string, string>): AppError {
  return new AppError('VALIDATION.FAILED', 422, fields);
}
