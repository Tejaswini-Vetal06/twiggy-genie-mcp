import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute() {
  const { user, authChecked } = useAuth();

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDFC] text-sm font-bold text-[#777777]">
        Checking session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
