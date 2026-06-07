import { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { Spinner, ToastProvider } from '@somba/ui-web';
import './styles/global.css';
import './i18n';
import i18n from './i18n';
import { router } from './app/router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <I18nextProvider i18n={i18n}>
      <ToastProvider>
        <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner size={32} /></div>}>
          <RouterProvider router={router} />
        </Suspense>
      </ToastProvider>
    </I18nextProvider>
  </QueryClientProvider>,
);
