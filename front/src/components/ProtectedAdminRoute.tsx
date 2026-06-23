import { Navigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';

export function ProtectedAdminRoute({ children }: { children: React.ReactNode }) {
  const { isAdministrator } = useAppContext();

  if (!isAdministrator) {
    return <Navigate to="/" replace />;
  }

  return children;
}
