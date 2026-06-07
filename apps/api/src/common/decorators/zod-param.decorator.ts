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
      // Attach schema + paramType to the request so the global ZodValidationPipe can pick it up.
      // Because we use createParamDecorator we validate inline here for simplicity
      // (the global pipe validates params that carry metadata; this approach validates at extraction).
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
    })(schema);
}

/** Validates `req.body` against the given Zod schema. */
export const ZBody = zodParamFactory('body');

/** Validates `req.query` against the given Zod schema. */
export const ZQuery = zodParamFactory('query');

/** Validates `req.params` against the given Zod schema. */
export const ZParam = zodParamFactory('param');
