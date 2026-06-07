import { useMutation } from '@tanstack/react-query';
import type {
  AuthTokens,
  RegisterReq,
  RegisterRes,
  LoginReq,
  OtpVerifyReq,
  OtpResendReq,
  ForgotReq,
  ResetReq,
  FirstPasswordReq,
} from '@somba/contracts';
import { apiFetch } from '../client';

export function useRegister() {
  return useMutation({
    mutationFn: (body: RegisterReq) =>
      apiFetch<RegisterRes>('/auth/register', { method: 'POST', body, auth: false }),
  });
}

export function useLogin() {
  return useMutation({
    mutationFn: (body: LoginReq) =>
      apiFetch<AuthTokens>('/auth/login', { method: 'POST', body, auth: false }),
  });
}

export function useVerifyOtp() {
  return useMutation({
    mutationFn: (body: OtpVerifyReq) =>
      apiFetch<AuthTokens | { verified: boolean }>('/auth/otp/verify', {
        method: 'POST',
        body,
        auth: false,
      }),
  });
}

export function useResendOtp() {
  return useMutation({
    mutationFn: (body: OtpResendReq) =>
      apiFetch<{ sent: boolean }>('/auth/otp/resend', { method: 'POST', body, auth: false }),
  });
}

export function useForgot() {
  return useMutation({
    mutationFn: (body: ForgotReq) =>
      apiFetch<{ sent: boolean; devOtp?: string }>('/auth/password/forgot', {
        method: 'POST',
        body,
        auth: false,
      }),
  });
}

export function useReset() {
  return useMutation({
    mutationFn: (body: ResetReq) =>
      apiFetch<void>('/auth/password/reset', { method: 'POST', body, auth: false }),
  });
}

export function useFirstPassword() {
  return useMutation({
    mutationFn: (body: FirstPasswordReq) =>
      apiFetch<void>('/auth/first-password', { method: 'POST', body }),
  });
}
