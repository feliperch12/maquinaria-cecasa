import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  FileText,
  Fuel,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sun,
  Truck,
} from 'lucide-react';
import {
  getRolePermissions,
  TIME_HORIZONS,
  TIPOS_UNIDAD,
  type RolePermissions,
} from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import {
  AppSwitcher,
  ChangePinModal,
  ConnectionStatusDot,
  formatRoleLabel,
  MultiSelectFilter,
  ReadOnlyBanner,
  RolePreviewBanner,
  SearchInput,
  UserImpersonationSelect,
  type ConnectionStatusMode,
  type MultiSelectOption,
} from '../../kit';
import type { TipoUnidad } from '../../types';
import { QuickActionModal } from '../modals';
import { MobileBottomNav } from './MobileBottomNav';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'cecasa_sidebar_collapsed';

function readInitialSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) {
    return 'EC';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  isVisible: (perms: RolePermissions) => boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard, isVisible: (p) => p.canAccessInicio },
  { to: '/flotilla', label: 'Flotilla y Seguros', icon: Truck, isVisible: (p) => p.canAccessFlotilla },
  { to: '/tco', label: 'Tabulador TCO', icon: BarChart3, isVisible: (p) => p.canAccessTco },
  { to: '/operacion', label: 'Operación Diaria', icon: Fuel, isVisible: (p) => p.canAccessOperacion },
  { to: '/reportes', label: 'Reportes PDF', icon: FileText, isVisible: (p) => p.canAccessReportes },
  { to: '/administracion', label: 'Administración', icon: Settings, isVisible: (p) => p.canAccessAdmin },
];

const TIPO_UNIDAD_OPTIONS: readonly MultiSelectOption<TipoUnidad>[] = TIPOS_UNIDAD.map(
  (tipo) => ({
    value: tipo,
    label: tipo,
  }),
);

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps): React.JSX.Element {
  const {
    data,
    horizon,
    setHorizon,
    selectedTiposUnidad,
    setSelectedTiposUnidad,
    globalSearch,
    setGlobalSearch,
    theme,
    isDark,
    toggleTheme,
    authenticatedUser,
    impersonatedUser,
    impersonatedUserId,
    effectiveUser,
    setImpersonatedUserId,
    readOnly,
    isSheetsMode,
    sheetsReadOnly,
    isSyncing,
    syncNow,
    permissions,
    logout,
    changePin,
    quickActionOpen,
    setQuickActionOpen,
  } = useAppContext();

  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  useEffect(() => {
    setMobileFiltersOpen(false);
  }, [pathname]);

  const handleSetCollapsed = (next: boolean): void => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
    } catch {
      // Ignorar restricciones de almacenamiento local.
    }
  };

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => item.isVisible(permissions)),
    [permissions],
  );

  const showGlobalFilters =
    pathname === '/' ||
    pathname === '/flotilla' ||
    pathname === '/tco' ||
    pathname === '/operacion';

  const showMobileFilterToggle = showGlobalFilters || pathname === '/administracion';
  const hasActiveMobileFilters =
    globalSearch.trim().length > 0 || (showGlobalFilters && selectedTiposUnidad.length > 0);

  const canImpersonate = Boolean(
    authenticatedUser && getRolePermissions(authenticatedUser.ROL).canImpersonate,
  );

  const connectionMode: ConnectionStatusMode = isSheetsMode
    ? sheetsReadOnly
      ? 'readonly'
      : 'online'
    : readOnly
      ? 'readonly'
      : 'local';

  const impersonationAuthUser = useMemo(() => {
    if (!authenticatedUser) {
      return null;
    }
    return getRolePermissions(authenticatedUser.ROL).canImpersonate
      ? { ...authenticatedUser, ROL: 'ADMIN' }
      : authenticatedUser;
  }, [authenticatedUser]);

  const userInitials = useMemo(
    () => getInitials(effectiveUser?.NOMBRE_COMPLETO ?? ''),
    [effectiveUser?.NOMBRE_COMPLETO],
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#F6F9FB] text-[#26292B] dark:bg-[#0B0F19] dark:text-[#F1F5F9]">
      {/* SIDEBAR FIJA DESKTOP (240px / 72px) */}
      <aside
        aria-label="Barra lateral de navegación"
        className={`sticky top-0 hidden h-screen shrink-0 flex-col justify-between border-r border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] transition-[width] duration-150 lg:flex dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] ${
          collapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        <div className="flex min-h-0 flex-col">
          {/* Marca (h-[68px]) */}
          <div
            className={`flex h-[68px] items-center border-b border-[rgba(0,53,87,0.12)] px-3.5 dark:border-[rgba(255,255,255,0.08)] ${
              collapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            {collapsed ? (
              <img
                src={`${import.meta.env.BASE_URL}logo-cecasa-c.png`}
                alt="CECASA"
                className="h-8 w-8 shrink-0 object-contain"
              />
            ) : (
              <>
                <div className="flex min-w-0 items-center gap-2">
                  <img
                    src={`${import.meta.env.BASE_URL}logo-cecasa-c.png`}
                    alt="Logotipo CECASA"
                    className="h-7 w-7 shrink-0 object-contain"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold leading-tight text-[#003557] dark:text-[#F1F5F9]">
                      Maquinaria CECASA
                    </p>
                    <p className="truncate text-[9.5px] font-semibold uppercase tracking-[0.04em] text-[#58595B] dark:text-[#94A3B8]">
                      FLOTILLA Y MANTENIMIENTO
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSetCollapsed(true)}
                  aria-label="Colapsar barra lateral"
                  title="Colapsar barra lateral"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] text-[#58595B] transition-colors hover:bg-[#EDF4F8] hover:text-[#003557] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9] dark:focus-visible:ring-[#1E7A9E]"
                >
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {/* AppSwitcher + botón PanelLeftOpen cuando está colapsada */}
          <div
            className={`flex flex-col gap-2 border-b border-[rgba(0,53,87,0.12)] px-3 py-3 dark:border-[rgba(255,255,255,0.08)] ${
              collapsed ? 'items-center' : ''
            }`}
          >
            <AppSwitcher
              currentAppId="maquinaria-cecasa"
              collapsed={collapsed}
              currentTheme={theme}
              currentUserEmail={effectiveUser?.EMAIL}
              isAdmin={Boolean(effectiveUser && getRolePermissions(effectiveUser.ROL).canImpersonate)}
            />
            {collapsed ? (
              <button
                type="button"
                onClick={() => handleSetCollapsed(false)}
                aria-label="Expandir barra lateral"
                title="Expandir barra lateral"
                className="inline-flex h-9 w-10 items-center justify-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#0B0F19] dark:focus-visible:ring-[#1E7A9E]"
              >
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Navegación principal */}
          <nav
            aria-label="Navegación principal"
            className="flex flex-col gap-1 px-3 py-3"
          >
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center rounded-lg text-[13px] font-medium transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                      collapsed ? 'h-10 justify-center px-2' : 'gap-3 px-3 py-2'
                    } ${
                      isActive
                        ? 'bg-[#003557] text-white dark:bg-[#1E7A9E] dark:text-white'
                        : 'text-[#58595B] hover:bg-[#EDF4F8] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:bg-[#192234] dark:hover:text-[#F1F5F9]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  {!collapsed ? <span className="truncate">{item.label}</span> : null}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Pie fijo Sidebar (una sola tarjeta contenedora) */}
        <div className="border-t border-[rgba(0,53,87,0.12)] p-3 dark:border-[rgba(255,255,255,0.08)]">
          {!collapsed ? (
            <div className="flex flex-col gap-2.5 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
              {effectiveUser ? (
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#176180] text-xs font-bold text-white"
                  >
                    {userInitials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                      {effectiveUser.NOMBRE_COMPLETO}
                    </p>
                    <p className="truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                      {formatRoleLabel(effectiveUser.ROL)}
                    </p>
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => setPinModalOpen(true)}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#F1F5F9] dark:hover:bg-[#0B0F19] dark:focus-visible:ring-[#1E7A9E]"
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Cambiar mi PIN</span>
              </button>

              <UserImpersonationSelect
                authenticatedUser={impersonationAuthUser}
                users={data.usuarios}
                impersonatedUserId={impersonatedUserId}
                onSelectUser={setImpersonatedUserId}
                label="Vista previa"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              {effectiveUser ? (
                <span
                  title={`${effectiveUser.NOMBRE_COMPLETO} · ${formatRoleLabel(effectiveUser.ROL)}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#176180] text-xs font-bold text-white"
                >
                  {userInitials}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setPinModalOpen(true)}
                aria-label="Cambiar mi PIN"
                title="Cambiar mi PIN"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#26292B] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826] dark:focus-visible:ring-[#1E7A9E]"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* CONTENEDOR PRINCIPAL */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        {/* TOPBAR FIJA */}
        <header className="sticky top-0 z-30 flex h-[60px] shrink-0 items-center justify-between gap-2 border-b border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 lg:h-[68px] lg:px-6 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
          {/* Barra móvil compacta (< lg) */}
          <div className="flex min-w-0 flex-1 items-center justify-between gap-2 lg:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <img
                src={`${import.meta.env.BASE_URL}logo-cecasa-c.png`}
                alt="CECASA"
                className="h-7 w-7 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold leading-tight text-[#003557] dark:text-[#F1F5F9]">
                  Maquinaria
                </p>
                <div className="mt-0.5 flex items-center gap-1">
                  <ConnectionStatusDot mode={connectionMode} />
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {showMobileFilterToggle ? (
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((prev) => !prev)}
                  aria-expanded={mobileFiltersOpen}
                  aria-label="Mostrar u ocultar filtros"
                  className={`relative inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[4px] border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                    mobileFiltersOpen || hasActiveMobileFilters
                      ? 'border-[#003557] bg-[#EDF4F8] text-[#003557] dark:border-[#1E7A9E] dark:bg-[#192234] dark:text-[#F1F5F9]'
                      : 'border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#003557] hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826]'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Filtros</span>
                  {hasActiveMobileFilters ? (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[#176180] dark:bg-[#38BDF8]"
                    />
                  ) : null}
                </button>
              ) : null}

              {!readOnly ? (
                <button
                  type="button"
                  onClick={() => setQuickActionOpen(true)}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-[4px] bg-[#003557] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#176180] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180] dark:focus-visible:ring-[#1E7A9E]"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Registrar</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={isSyncing}
                aria-label="Sincronizar información"
                title="Sincronizar información"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826] dark:focus-visible:ring-[#1E7A9E]"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Barra desktop (>= lg) */}
          <div className="hidden min-w-0 flex-1 items-center gap-2 lg:flex">
            <SearchInput
              value={globalSearch}
              onChange={setGlobalSearch}
              placeholder="Buscar unidad o folio..."
              ariaLabel="Buscador global"
              enableShortcut
              className="w-[180px] xl:w-[220px] min-w-0 md:!min-w-0 shrink"
            />

            {showGlobalFilters ? (
              <>
                {/* Horizonte temporal segmentado */}
                <div
                  role="group"
                  aria-label="Horizonte temporal"
                  className="inline-flex shrink-0 items-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] p-0.5 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
                >
                  {TIME_HORIZONS.map((h) => {
                    const active = horizon === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setHorizon(h)}
                        className={`rounded-[4px] px-2 py-1 text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                          active
                            ? 'bg-[#003557] text-white dark:bg-[#1E7A9E] dark:text-white'
                            : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>

                {/* Filtro Tipo de Unidad */}
                <MultiSelectFilter
                  label="Tipo"
                  ariaLabel="Filtrar por tipo de unidad"
                  options={TIPO_UNIDAD_OPTIONS}
                  selected={selectedTiposUnidad}
                  onChange={setSelectedTiposUnidad}
                  searchPlaceholder="Filtrar tipo..."
                  className="shrink-0"
                />
              </>
            ) : null}
          </div>

          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <ConnectionStatusDot mode={connectionMode} />

            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={isSyncing}
              aria-label="Sincronizar información"
              title="Sincronizar información"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:opacity-60 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826] dark:focus-visible:ring-[#1E7A9E]"
            >
              <RefreshCw
                className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
              title={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:hover:bg-[#121826] dark:focus-visible:ring-[#1E7A9E]"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[#003557]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#58595B] transition-colors hover:border-[#C62828]/40 hover:bg-[#C62828]/10 hover:text-[#C62828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C62828] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#94A3B8] dark:hover:border-[#C62828]/50 dark:hover:bg-[#C62828]/20 dark:hover:text-[#FCA5A5]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* CTA Primario Topbar (oculto para Consulta) */}
            {!readOnly ? (
              <button
                type="button"
                onClick={() => setQuickActionOpen(true)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] bg-[#003557] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#176180] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180] dark:focus-visible:ring-[#1E7A9E]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Registrar</span>
              </button>
            ) : null}
          </div>
        </header>

        {/* Panel colapsable de filtros globales en < lg */}
        {mobileFiltersOpen && showMobileFilterToggle ? (
          <div className="shrink-0 space-y-2.5 border-b border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 py-3 lg:hidden dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
            <SearchInput
              value={globalSearch}
              onChange={setGlobalSearch}
              placeholder="Buscar unidad o folio..."
              ariaLabel="Buscador global"
              className="w-full min-w-0"
            />

            {showGlobalFilters ? (
              <>
                <div
                  role="group"
                  aria-label="Horizonte temporal"
                  className="grid grid-cols-5 gap-1 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] p-1 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
                >
                  {TIME_HORIZONS.map((h) => {
                    const active = horizon === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setHorizon(h)}
                        className={`flex h-10 items-center justify-center rounded-[4px] text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                          active
                            ? 'bg-[#003557] text-white dark:bg-[#1E7A9E] dark:text-white'
                            : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <MultiSelectFilter
                    label="Tipo"
                    ariaLabel="Filtrar por tipo de unidad"
                    options={TIPO_UNIDAD_OPTIONS}
                    selected={selectedTiposUnidad}
                    onChange={setSelectedTiposUnidad}
                    searchPlaceholder="Filtrar tipo..."
                    className="w-full"
                  />
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        <RolePreviewBanner
          impersonatedUser={impersonatedUser}
          privacyNotice={!permissions.canWrite ? 'Solo consulta' : undefined}
          onExitPreview={() => setImpersonatedUserId(null)}
        />
        <ReadOnlyBanner
          visible={readOnly && !impersonatedUser}
          message={
            sheetsReadOnly
              ? 'Modo consulta activo: los cambios están temporalmente deshabilitados.'
              : `Modo consulta (${permissions.role}): puedes revisar información y generar reportes PDF/CSV sin modificar registros.`
          }
        />

        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 pb-20 lg:p-6 lg:pb-6">
          {children}
        </main>
      </div>

      <MobileBottomNav
        permissions={permissions}
        effectiveUser={effectiveUser}
        userInitials={userInitials}
        impersonationAuthUser={impersonationAuthUser}
        canImpersonate={canImpersonate}
        users={data.usuarios}
        impersonatedUserId={impersonatedUserId}
        onSelectImpersonatedUser={setImpersonatedUserId}
        theme={theme}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenChangePin={() => setPinModalOpen(true)}
        onLogout={logout}
      />

      <ChangePinModal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        currentUser={authenticatedUser}
        onSubmit={changePin}
        isReadOnly={sheetsReadOnly}
      />
      <QuickActionModal
        open={quickActionOpen}
        onClose={() => setQuickActionOpen(false)}
      />
    </div>
  );
}
