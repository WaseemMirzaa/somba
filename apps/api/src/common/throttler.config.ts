import { ThrottlerModule } from '@nestjs/throttler';

/**
 * Named throttler buckets (§7.11):
 *   default: 120 requests per 60s
 *   auth:    10  requests per 60s  (login, register)
 *   otp:     5   requests per 60s  (otp verify, resend, forgot)
 *
 * Payment bucket declared for completeness (unused until P2).
 * Applied globally via ThrottlerGuard in CommonModule.
 * Per-route overrides use @Throttle({ auth: { limit, ttl } }) etc.
 */
export const ThrottlerModuleConfig = ThrottlerModule.forRoot([
  { name: 'default', ttl: 60_000, limit: 120 },
  { name: 'auth', ttl: 60_000, limit: 10 },
  { name: 'otp', ttl: 60_000, limit: 5 },
]);
