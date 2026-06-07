import { Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import type { PublicUser } from '@somba/contracts';
import { Spinner, ToastProvider } from '@somba/ui-web';
import './styles/global.css';
import './i18n';
import i18n from './i18n';
import { router } from './app/router';
import { apiFetch } from './api/client';
import { getRefreshToken, useSessionStore } from './stores/session';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function FullScreenSpinner() {
  return (
    <div className="flex h-full items-center justify-center">
      <Spinner size={32} />
    </div>
  );
}

function Root() {
  const [restoring, setRestoring] = useState<boolean>(() => getRefreshToken() !== null);

  useEffect(() => {
    if (getRefreshToken() === null) return;
    let cancelled = false;
    void (async () => {
      try {
        // apiFetch performs the refresh-on-401 internally; calling an
        // authenticated endpoint with a stale/absent access token triggers the
        // single refresh + retry, then returns the user.
        const me = await apiFetch<PublicUser>('/me');
        const refreshToken = getRefreshToken();
        const accessToken = useSessionStore.getState().accessToken;
        if (!cancelled && accessToken && refreshToken) {
          useSessionStore.getState().setSession(accessToken, refreshToken, me);
        }
      } catch {
        if (!cancelled) useSessionStore.getState().clear();
      } finally {
        if (!cancelled) setRestoring(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (restoring) return <FullScreenSpinner />;

  return (
    <Suspense fallback={<FullScreenSpinner />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <I18nextProvider i18n={i18n}>
      <ToastProvider>
        <Root />
      </ToastProvider>
    </I18nextProvider>
  </QueryClientProvider>,
);
