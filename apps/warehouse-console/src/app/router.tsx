import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { RequireAuth, RequireGuest } from './guards';
import { LoginScreen } from '../features/auth/LoginScreen';
import { FirstPasswordScreen } from '../features/auth/FirstPasswordScreen';
import { InboundScreen } from '../features/inbound/InboundScreen';
import { BatchesScreen } from '../features/batches/BatchesScreen';
import { ReturnsScreen } from '../features/returns/ReturnsScreen';
import { CodScreen } from '../features/cod/CodScreen';
import { AgedScreen } from '../features/aged/AgedScreen';
import { DashboardScreen } from '../features/dashboard/DashboardScreen';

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
      { path: '/first-password', element: <FirstPasswordScreen /> },
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <InboundScreen /> },
          { path: '/batches', element: <BatchesScreen /> },
          { path: '/returns', element: <ReturnsScreen /> },
          { path: '/cod', element: <CodScreen /> },
          { path: '/aged', element: <AgedScreen /> },
          { path: '/dashboard', element: <DashboardScreen /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
