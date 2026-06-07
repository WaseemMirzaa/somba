import { z } from 'zod';

export const zFlagUnavailableReq = z.object({
  reason: z.string().min(3).max(120),
});

export type FlagUnavailableReq = z.infer<typeof zFlagUnavailableReq>;
