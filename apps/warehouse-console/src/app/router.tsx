import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { RequireAuth, RequireGuest } from './guards';
import { LoginScreen } from '../features/auth/LoginScreen';
import { DashboardScreen } from '../features/warehouse/DashboardScreen';
import { InboundScreen } from '../features/warehouse/InboundScreen';
import { DispatchScreen } from '../features/warehouse/DispatchScreen';

export const router = createBrowserRouter([
  {
    element: <RequireGuest />,
    children: [
      { path: '/login', element: <LoginScreen /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <DashboardScreen /> },
          { path: '/inbound', element: <InboundScreen /> },
          { path: '/dispatch', element: <DispatchScreen /> },
        ],
      },
    ],
  },
  {
    path: '/wrong-role',
    element: (
      <div className="flex h-full items-center justify-center bg-bg">
        <div className="w-full max-w-md rounded-lg bg-surface p-8 text-center shadow-md">
          <h1 className="font-display text-2xl font-semibold">Access Denied</h1>
          <p className="mt-4 text-ink-secondary">This console is for warehouse staff only.</p>
        </div>
      </div>
    ),
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
