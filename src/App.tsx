import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AccessGate } from './components/auth/AccessGate';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppProvider, useAppContext } from './context/AppContext';
import { AdministracionPage } from './pages/AdministracionPage';
import { FlotillaPage } from './pages/FlotillaPage';
import { InicioPage } from './pages/InicioPage';
import { OperacionPage } from './pages/OperacionPage';
import { TabuladorTcoPage } from './pages/TabuladorTcoPage';

function AdminGuard(): React.JSX.Element {
  const { canAccessAdmin } = useAppContext();
  if (!canAccessAdmin) {
    return <Navigate to="/" replace />;
  }
  return <AdministracionPage />;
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
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<InicioPage />} />
            <Route path="/flotilla" element={<FlotillaPage />} />
            <Route path="/tco" element={<TabuladorTcoPage />} />
            <Route path="/operacion" element={<OperacionPage />} />
            <Route path="/administracion" element={<AdminGuard />} />
            <Route path="*" element={<Navigate to="/" replace />} />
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
