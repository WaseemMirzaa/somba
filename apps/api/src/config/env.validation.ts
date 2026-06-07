import { z } from 'zod';

const envSchema = z.object({
  APP_PROFILE: z.enum(['development', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATA_SOURCE_MODE: z.enum(['mock', 'live']).default('mock'),
  MOCK_PERSIST: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  MOCK_LATENCY_MS: z.coerce.number().int().nonnegative().default(0),
  SEED_FROM: z.string().default('/mock-data'),
  APP_VERSION: z.string().default('0.1.0'),
  JWT_ACCESS_SECRET: z.string().min(1),
  JWT_REFRESH_SECRET: z.string().min(1),
  JWT_ACCESS_TTL: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL: z.coerce.number().int().positive().default(2592000),
  OTP_TTL_SECONDS: z.coerce.number().int().positive().default(600),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  // live-mode (optional in mock)
  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().default('somba'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().default('somba'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Environment validation failed:\n${issues}`);
  }
  return result.data;
}
