import { create } from 'zustand';
import type { PublicUser } from '@somba/contracts';

const REFRESH_KEY = 'somba.warehouse.refresh';

type SessionState = {
  accessToken: string | null;
  user: PublicUser | null;
  setSession: (accessToken: string, refreshToken: string, user: PublicUser) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setUser: (user: PublicUser) => void;
  clear: () => void;
};

export const useSessionStore = create<SessionState>((set) => ({
  accessToken: null,
  user: null,
  setSession: (accessToken, refreshToken, user) => {
    localStorage.setItem(REFRESH_KEY, refreshToken);
    set({ accessToken, user });
  },
  setTokens: (accessToken, refreshToken) => {
    localStorage.setItem(REFRESH_KEY, refreshToken);
    set({ accessToken });
  },
  setUser: (user) => set({ user }),
  clear: () => {
    localStorage.removeItem(REFRESH_KEY);
    set({ accessToken: null, user: null });
  },
}));

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY);
}
