import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AccessGate } from './kit';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppProvider, useAppContext } from './context/AppContext';
import { AdministracionPage } from './pages/AdministracionPage';
import { FlotillaPage } from './pages/FlotillaPage';
import { InicioPage } from './pages/InicioPage';
import { OperacionPage } from './pages/OperacionPage';
import { ReportesPage } from './pages/ReportesPage';
import { TabuladorTcoPage } from './pages/TabuladorTcoPage';

function TcoGuard(): React.JSX.Element {
  const { permissions } = useAppContext();
  if (!permissions.canAccessTco) {
    return <Navigate to={permissions.defaultRoute} replace />;
  }
  return <TabuladorTcoPage />;
}

function OperacionGuard(): React.JSX.Element {
  const { permissions } = useAppContext();
  if (!permissions.canAccessOperacion) {
    return <Navigate to={permissions.defaultRoute} replace />;
  }
  return <OperacionPage />;
}

function AdminGuard(): React.JSX.Element {
  const { permissions } = useAppContext();
  if (!permissions.canAccessAdmin) {
    return <Navigate to={permissions.defaultRoute} replace />;
  }
  return <AdministracionPage />;
}

function RoleDefaultRouteSync(): null {
  const { effectiveUser, permissions } = useAppContext();
  const navigate = useNavigate();
  const lastUserKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const userKey = effectiveUser ? `${effectiveUser.ID_USUARIO}|${permissions.role}` : null;
    if (!userKey) {
      lastUserKeyRef.current = null;
      return;
    }
    if (lastUserKeyRef.current !== userKey) {
      lastUserKeyRef.current = userKey;
      navigate(permissions.defaultRoute, { replace: true });
    }
  }, [effectiveUser, permissions.role, permissions.defaultRoute, navigate]);

  return null;
}

function AppRouterContent(): React.JSX.Element {
  const {
    data,
    loading,
    isSyncing,
    isRestoringSession,
    isDark,
    toggleTheme,
    authenticatedUser,
    permissions,
    login,
    demoLogin,
    syncNow,
  } = useAppContext();

  return (
    <AccessGate
      appTitle="Maquinaria CECASA"
      appSubtitle="FLOTILLA Y MANTENIMIENTO"
      users={data.usuarios}
      loading={loading}
      isRestoringSession={isRestoringSession}
      isSyncing={isSyncing}
      isDark={isDark}
      onToggleTheme={toggleTheme}
      onLogin={login}
      onDemoLogin={demoLogin}
      onRetryLoad={syncNow}
      isAuthenticated={Boolean(authenticatedUser)}
    >
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <RoleDefaultRouteSync />
        <AppShell>
          <Routes>
            <Route path="/" element={<InicioPage />} />
            <Route path="/flotilla" element={<FlotillaPage />} />
            <Route path="/tco" element={<TcoGuard />} />
            <Route path="/operacion" element={<OperacionGuard />} />
            <Route path="/reportes" element={<ReportesPage />} />
            <Route path="/administracion" element={<AdminGuard />} />
            <Route path="*" element={<Navigate to={permissions.defaultRoute} replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AccessGate>
  );
}

export function App(): React.JSX.Element {
  return (
    <AppProvider>
      <AppRouterContent />
      <ToastContainer />
    </AppProvider>
  );
}

export default App;
