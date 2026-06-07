import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { ZodSchema } from 'zod';

export const ZOD_SCHEMA_KEY = 'zodSchema';
export const ZOD_PARAM_TYPE_KEY = 'zodParamType';

export type ZodParamType = 'body' | 'query' | 'param';

/**
 * Attaches a Zod schema to a controller method parameter.
 * The global ZodValidationPipe reads this schema and validates the value.
 *
 * @param schema - Zod schema to validate against
 * @param paramType - which part of the request to read: 'body' | 'query' | 'param'
 */
function zodParamFactory(paramType: ZodParamType) {
  return (schema: ZodSchema): ParameterDecorator =>
    createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
      const req = ctx.switchToHttp().getRequest();
      const value =
        paramType === 'body' ? req.body : paramType === 'query' ? req.query : req.params;
      // Validate inline using the schema captured in the closure.
      // NOTE: we pass null (not schema) as the createParamDecorator data argument below,
      // because NestJS detects any object with a .transform() method as a pipe
      // (zod schemas have .transform()) — passing schema as data would cause it to be
      // treated as a pipe, transforming the value to a ZodEffects object instead of
      // returning the parsed data. null avoids this; schema is accessed via closure.
      const result = schema.safeParse(value);
      if (!result.success) {
        const fields: Record<string, string> = {};
        for (const issue of result.error.issues) {
          const key = issue.path.join('.') || '_';
          fields[key] = issue.message;
        }
        const { AppError } = require('../../utils/errors');
        throw new AppError('VALIDATION.FAILED', 422, fields);
      }
      return result.data;
    })(null);
}

/** Validates `req.body` against the given Zod schema. */
export const ZBody = zodParamFactory('body');

/** Validates `req.query` against the given Zod schema. */
export const ZQuery = zodParamFactory('query');

/** Validates `req.params` against the given Zod schema. */
export const ZParam = zodParamFactory('param');
