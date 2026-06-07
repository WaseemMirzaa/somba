import { ThrottlerModule } from '@nestjs/throttler';

/**
 * Named throttler buckets (§7.11) — LOCKED scoping semantics (Fix round 3 / F1):
 *
 *   default: 120 / 60s  — GLOBALLY ACTIVE on every route (opt-OUT).
 *   auth:    10  / 60s  — OPT-IN: login, register only.
 *   otp:     8   / 60s  — OPT-IN: otp verify/resend, password forgot.
 *                          (8 > OTP_MAX_ATTEMPTS=5 so AUTH.OTP_MAX_ATTEMPTS
 *                           surfaces before the generic RATE_LIMITED — F2.)
 *
 * @nestjs/throttler v6: EVERY named bucket applies to EVERY route unless the
 * route/controller carries @SkipThrottle({ <name>: true }). Therefore each
 * controller skips auth+otp at controller scope, and the specific auth/otp
 * routes re-enable exactly one bucket via @SkipThrottle({ <name>: false }) +
 * @Throttle({ <name>: { limit, ttl } }). DO NOT add a bucket here without
 * deciding its skip strategy or it will silently cap unrelated routes.
 */
export const ThrottlerModuleConfig = ThrottlerModule.forRoot([
  { name: 'default', ttl: 60_000, limit: 120 },
  { name: 'auth', ttl: 60_000, limit: 10 },
  { name: 'otp', ttl: 60_000, limit: 8 },
]);
