import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';
import { AppProvider } from './context/AppContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedAdminRoute } from './components/ProtectedAdminRoute';
import { DashboardPage } from './pages/DashboardPage';
import { SearchPage } from './pages/SearchPage';
import { AdminPage } from './pages/AdminPage';

const pageTitles: Record<string, string> = {
  '/': 'Tableau de bord',
  '/recherche': 'Recherche / Consultation',
  '/administration': 'Administration',
};

function AppRoutes() {
  const location = useLocation();
  const title = pageTitles[location.pathname] ?? 'Stockage FEC';

  return (
    <AppLayout title={title}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/recherche" element={<SearchPage />} />
        <Route path="/administration" element={
          <ProtectedAdminRoute>
            <AdminPage />
          </ProtectedAdminRoute>
        } />
      </Routes>
    </AppLayout>
  );
}

function App() {
  return (
    <FluentProvider theme={webLightTheme}>
      <AppProvider>
        <BrowserRouter
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
    </FluentProvider>
  );
}

export default App;
