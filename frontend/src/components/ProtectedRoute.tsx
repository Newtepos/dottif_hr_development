import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '@/store';
import type { Role } from '@/types/auth';
import { useT } from '@/i18n';

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** Roles allowed on this page. Omit to allow any signed-in user. The API enforces the same rules. */
  roles?: Role[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, roles }) => {
  const { status, user } = useStore();
  const location = useLocation();
  const { t } = useT();

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">{t('common.loading')}</div>
      </div>
    );
  }

  if (status === 'anonymous' || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/access-denied" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
