import { Logger } from '@nestjs/common';

/**
 * Thin wrapper around NestJS Logger.
 * Use per-context loggers in services via `new AppLogger('ContextName')`.
 */
export class AppLogger extends Logger {
  constructor(context: string) {
    super(context);
  }
}

/** Convenience singleton for utilities that don't have a class context. */
export const logger = new AppLogger('App');
