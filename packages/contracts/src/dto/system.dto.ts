import { z } from 'zod';
import { zLocale } from '../enums';

export const zHealthRes = z.object({
  status: z.literal('ok'),
  uptimeSec: z.number().int().nonnegative(),
  mode: z.string(),
  timestamp: z.string(),
});

export type HealthRes = z.infer<typeof zHealthRes>;

export const zConfigRes = z.object({
  mode: z.enum(['mock', 'live']),
  profile: z.string(),
  version: z.string(),
  supportedLocales: z.array(zLocale),
  currencyDisplay: z.array(z.string()),
  fxRate: z.number(),
});

export type ConfigRes = z.infer<typeof zConfigRes>;
