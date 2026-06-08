import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSessionStore } from '../stores/session';

export function RequireAuth() {
  const { pathname } = useLocation();
  const { accessToken, user } = useSessionStore();
  if (!accessToken) return <Navigate to="/login" replace />;
  
  if (user && user.role !== 'super_admin' && user.role !== 'sub_admin') {
    return <Navigate to="/login" replace />;
  }
  
  if (user?.mustSetPassword && pathname !== '/first-password') {
    return <Navigate to="/first-password" replace />;
  }
  return <Outlet />;
}

export function RequireGuest() {
  const { accessToken } = useSessionStore();
  if (accessToken) return <Navigate to="/" replace />;
  return <Outlet />;
}
