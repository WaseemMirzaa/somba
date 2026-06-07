import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';

/**
 * Global ZodValidationPipe.
 *
 * Validation is performed inline by @ZBody/@ZQuery/@ZParam param decorators
 * (see decorators/zod-param.decorator.ts), which throw AppError('VALIDATION.FAILED')
 * on failure before the pipe is invoked for that argument.
 *
 * This global pipe is a pass-through: it exists as the required NestJS
 * useGlobalPipes registration point. The actual schema validation lives in the
 * ZBody/ZQuery/ZParam createParamDecorator factories so each parameter carries
 * its own schema at the point of extraction.
 *
 * If a route uses raw @Body() without a Zod decorator, this pipe passes it
 * through unvalidated (controllers must not use raw @Body() — they must use @ZBody).
 */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, _metadata: ArgumentMetadata): unknown {
    // Validation happens in the @ZBody / @ZQuery / @ZParam param decorators.
    // This pipe is intentionally a pass-through to satisfy the global pipe slot.
    return value;
  }
}
