import { z } from 'zod';
import { zLocale } from '../enums';

export const zUpdateMeReq = z.object({
  name: z.string().min(2).max(160).optional(),
  email: z.string().email().optional(),
  phone: z
    .string()
    .regex(/^\+243\d{9}$/)
    .optional(),
});

export type UpdateMeReq = z.infer<typeof zUpdateMeReq>;

export const zSetLanguageReq = z.object({
  language: zLocale,
});

export type SetLanguageReq = z.infer<typeof zSetLanguageReq>;
