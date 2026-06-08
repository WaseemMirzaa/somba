import { useMutation } from '@tanstack/react-query';
import type { LoginReq, AuthTokens, FirstPasswordReq } from '@somba/contracts';
import { apiFetch } from '../client';

export function useLogin() {
  return useMutation({
    mutationFn: (body: LoginReq) => apiFetch<AuthTokens>('/auth/login', { method: 'POST', body, auth: false }),
  });
}

export function useFirstPassword() {
  return useMutation({
    mutationFn: (body: FirstPasswordReq) =>
      apiFetch<void>('/auth/first-password', { method: 'POST', body }),
  });
}
