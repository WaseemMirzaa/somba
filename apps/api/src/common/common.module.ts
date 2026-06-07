import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import { EnvelopeInterceptor } from './interceptors/envelope.interceptor';
import { IdempotencyInterceptor } from './interceptors/idempotency.interceptor';
import { AuditInterceptor } from './interceptors/audit.interceptor';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { MustSetPasswordGuard } from './guards/must-set-password.guard';
import { ZodValidationPipe } from './pipes/zod-validation.pipe';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';
import { RequestContextMiddleware } from './middleware/request-context.middleware';
import { AUDIT_RECORDER } from './interfaces/audit-recorder';

@Global()
@Module({
  imports: [
    // JwtModule registered with empty defaults; sign/verify options supplied per-call in guards/services
    JwtModule.register({}),
  ],
  providers: [
    // Interceptors
    EnvelopeInterceptor,
    IdempotencyInterceptor,
    AuditInterceptor,

    // Guards
    JwtAuthGuard,
    RolesGuard,
    MustSetPasswordGuard,

    // Pipe
    ZodValidationPipe,

    // Filter
    AllExceptionsFilter,

    // TEMP no-op audit recorder; U8 SharedServicesModule overrides AUDIT_RECORDER with the real AuditService.
    {
      provide: AUDIT_RECORDER,
      useValue: { record: async () => {} },
    },

    // Global ThrottlerGuard — applied to all routes; per-route @Throttle() overrides bucket limits
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
  exports: [
    JwtModule,
    EnvelopeInterceptor,
    IdempotencyInterceptor,
    AuditInterceptor,
    JwtAuthGuard,
    RolesGuard,
    MustSetPasswordGuard,
    ZodValidationPipe,
    AllExceptionsFilter,
    AUDIT_RECORDER,
  ],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
