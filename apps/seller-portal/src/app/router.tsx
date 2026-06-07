import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { RequireAuth, RequireGuest } from './guards';
import { LoginScreen } from '../features/auth/LoginScreen';
import { RegisterScreen } from '../features/auth/RegisterScreen';
import { OtpScreen } from '../features/auth/OtpScreen';
import { ForgotScreen } from '../features/auth/ForgotScreen';
import { ResetScreen } from '../features/auth/ResetScreen';
import { FirstPasswordScreen } from '../features/auth/FirstPasswordScreen';
import { ProfileScreen } from '../features/account/ProfileScreen';
import { AddressBookScreen } from '../features/account/AddressBookScreen';

export const router = createBrowserRouter([
  {
    element: <RequireGuest />,
    children: [
      { path: '/login', element: <LoginScreen /> },
      { path: '/register', element: <RegisterScreen /> },
      { path: '/verify', element: <OtpScreen /> },
      { path: '/forgot', element: <ForgotScreen /> },
      { path: '/reset', element: <ResetScreen /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      { path: '/first-password', element: <FirstPasswordScreen /> },
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <ProfileScreen /> },
          { path: '/addresses', element: <AddressBookScreen /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
