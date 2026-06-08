import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { LoginReq, AuthTokens, PublicUser } from '@somba/contracts';
import { apiFetch } from '../client';
import { useSessionStore } from '../../stores/session';

export function useLogin() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async (data: LoginReq) => {
      const tokens = await apiFetch<AuthTokens>('/auth/login', {
        method: 'POST',
        body: data,
        auth: false,
      });
      const me = await apiFetch<PublicUser>('/me', {
        method: 'GET',
        auth: false,
      });
      return { tokens, me };
    },
    onSuccess: ({ tokens, me }) => {
      useSessionStore.getState().setSession(tokens.accessToken, tokens.refreshToken, me);
      navigate('/');
    },
  });
}

export function useLogout() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async () => {
      await apiFetch('/auth/logout', { method: 'POST' });
    },
    onSettled: () => {
      useSessionStore.getState().clear();
      navigate('/login');
    },
  });
}
