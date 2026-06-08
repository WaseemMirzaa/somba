import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { RequireAuth, RequireGuest } from './guards';
import { LoginScreen } from '../features/auth/LoginScreen';
import { FirstPasswordScreen } from '../features/auth/FirstPasswordScreen';
import { PayoutsScreen } from '../features/admin/PayoutsScreen';
import { AnalyticsScreen } from '../features/admin/AnalyticsScreen';
import { ReturnsScreen } from '../features/admin/ReturnsScreen';
import { CodRemittancesScreen } from '../features/admin/CodRemittancesScreen';
import { SellerApprovalScreen } from '../features/admin/SellerApprovalScreen';
import { PlatformSettingsScreen } from '../features/admin/PlatformSettingsScreen';
import { PromosScreen } from '../features/admin/PromosScreen';
import { UsersScreen } from '../features/admin/UsersScreen';
import { OrdersScreen } from '../features/admin/OrdersScreen';
import { DisputesScreen } from '../features/admin/DisputesScreen';
import { AuditLogScreen } from '../features/admin/AuditLogScreen';
import { ReviewsScreen } from '../features/admin/ReviewsScreen';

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
          { path: '/', element: <PayoutsScreen /> },
          { path: '/analytics', element: <AnalyticsScreen /> },
          { path: '/returns', element: <ReturnsScreen /> },
          { path: '/cod-remittances', element: <CodRemittancesScreen /> },
          { path: '/seller-approval', element: <SellerApprovalScreen /> },
          { path: '/settings', element: <PlatformSettingsScreen /> },
          { path: '/promos', element: <PromosScreen /> },
          { path: '/users', element: <UsersScreen /> },
          { path: '/orders', element: <OrdersScreen /> },
          { path: '/disputes', element: <DisputesScreen /> },
          { path: '/audit', element: <AuditLogScreen /> },
          { path: '/reviews', element: <ReviewsScreen /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
