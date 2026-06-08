import { useMutation } from '@tanstack/react-query';
import type { LoginReq, AuthTokens } from '@somba/contracts';
import { apiFetch } from '../client';

export function useLogin() {
  return useMutation({
    mutationFn: (body: LoginReq) => apiFetch<AuthTokens>('/auth/login', { method: 'POST', body, auth: false }),
  });
}
