import { z } from 'zod';
import { zLocale, zOtpPurpose } from '../enums';
import type { UserStatus } from '../enums';

// Password rule: min 8, max 72 (argon2/bcrypt safe)
export const zRegisterReq = z
  .object({
    role: z.enum(['buyer', 'seller']),
    name: z.string().min(2).max(160),
    email: z.string().email().max(190).optional(),
    phone: z
      .string()
      .regex(/^\+243\d{9}$/)
      .optional(),
    password: z.string().min(8).max(72),
    language: zLocale.default('fr'),
  })
  .refine((d) => d.email || d.phone, {
    message: 'At least one of email or phone is required',
    path: ['email'],
  });

export type RegisterReq = z.infer<typeof zRegisterReq>;

export const zLoginReq = z.object({
  // identifier = email or phone
  identifier: z.string().min(3),
  password: z.string().min(1),
});

export type LoginReq = z.infer<typeof zLoginReq>;

export const zOtpVerifyReq = z.object({
  identifier: z.string(),
  purpose: zOtpPurpose,
  code: z
    .string()
    .length(6)
    .regex(/^\d{6}$/),
});

export type OtpVerifyReq = z.infer<typeof zOtpVerifyReq>;

export const zOtpResendReq = z.object({
  identifier: z.string(),
  purpose: zOtpPurpose,
});

export type OtpResendReq = z.infer<typeof zOtpResendReq>;

export const zRefreshReq = z.object({
  refreshToken: z.string().min(10),
});

export type RefreshReq = z.infer<typeof zRefreshReq>;

export const zForgotReq = z.object({
  identifier: z.string(),
});

export type ForgotReq = z.infer<typeof zForgotReq>;

export const zResetReq = z.object({
  identifier: z.string(),
  code: z
    .string()
    .length(6)
    .regex(/^\d{6}$/),
  newPassword: z.string().min(8).max(72),
});

export type ResetReq = z.infer<typeof zResetReq>;

export const zFirstPasswordReq = z.object({
  newPassword: z.string().min(8).max(72),
});

export type FirstPasswordReq = z.infer<typeof zFirstPasswordReq>;

// Response types
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface RegisterRes {
  userId: string;
  status: UserStatus;
  otpRequired: boolean;
  devOtp?: string; // mock/non-prod only — never exposed in production
}
