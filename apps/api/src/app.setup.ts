import type { INestApplication } from '@nestjs/common';
import { ZodValidationPipe } from './common/pipes/zod-validation.pipe';
import { EnvelopeInterceptor } from './common/interceptors/envelope.interceptor';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';

/**
 * Applies all global pipes, interceptors, filters, and guards to the app.
 * Lives in its own side-effect-free module so the test harness can import it
 * without triggering bootstrap()/app.listen(). Consumed by both main.ts
 * (real server) and test/helpers/app-factory.ts (tests).
 */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalInterceptors(
    new EnvelopeInterceptor(),
    app.get(IdempotencyInterceptor),
    app.get(AuditInterceptor),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalGuards(app.get(JwtAuthGuard), app.get(RolesGuard));
}
