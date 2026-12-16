import { useMemo, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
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
  Settings,
  Sun,
  Truck,
} from 'lucide-react';
import { TIME_HORIZONS, TIPOS_UNIDAD, type RolePermissions } from '../../constants/catalogs';
import { useAppContext } from '../../context/AppContext';
import type { TipoUnidad } from '../../types';
import { ChangePinModal } from '../auth/ChangePinModal';
import { QuickActionModal } from '../modals';
import { MultiSelectFilter, type MultiSelectOption } from '../ui/MultiSelectFilter';
import { SearchInput } from '../ui/SearchInput';
import { AppSwitcher } from './AppSwitcher';
import { ConnectionStatusDot } from './ConnectionStatusDot';
import { ReadOnlyBanner } from './ReadOnlyBanner';
import { RolePreviewBanner } from './RolePreviewBanner';
import {
  formatRoleLabel,
  UserImpersonationSelect,
} from './UserImpersonationSelect';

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

  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(false);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => item.isVisible(permissions)),
    [permissions],
  );

  const connectionMode = isSheetsMode
    ? sheetsReadOnly
      ? 'sheets-readonly'
      : 'online'
    : readOnly
      ? 'readonly'
      : 'local';

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#F6F9FB] text-[#26292B] dark:bg-[#0B0F19] dark:text-[#F1F5F9]">
      {/* SIDEBAR FIJA */}
      <aside
        aria-label="Barra lateral de navegación"
        className={`sticky top-0 flex h-screen shrink-0 flex-col justify-between border-r border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] transition-[width] duration-150 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="flex min-h-0 flex-col">
          {/* Marca */}
          <div
            className={`flex h-16 items-center border-b border-[rgba(0,53,87,0.12)] px-3.5 dark:border-[rgba(255,255,255,0.08)] ${
              collapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            {collapsed ? (
              <img
                src="/logo-cecasa-c.png"
                alt="CECASA"
                className="h-8 w-8 shrink-0 object-contain"
              />
            ) : (
              <>
                <div className="flex min-w-0 items-center gap-2">
                  <img
                    src="/logo-cecasa-c.png"
                    alt="Logotipo CECASA"
                    className="h-7 w-7 shrink-0 object-contain"
                  />
                  <div className="min-w-0">
                    <p className="whitespace-nowrap text-[13px] font-semibold leading-tight text-[#003557] dark:text-[#F1F5F9]">
                      Maquinaria CECASA
                    </p>
                    <p className="whitespace-nowrap text-[9.5px] font-semibold uppercase tracking-[0.04em] text-[#58595B] dark:text-[#94A3B8]">
                      FLOTILLA Y MANTENIMIENTO
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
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
            />
            {collapsed ? (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expandir barra lateral"
                title="Expandir barra lateral"
                className="inline-flex h-9 w-10 items-center justify-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#0B0F19] dark:focus-visible:ring-[#1E7A9E]"
              >
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Navegación principal (5 rutas) */}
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
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {!collapsed ? <span className="truncate">{item.label}</span> : null}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Pie fijo Sidebar */}
        <div className="flex flex-col gap-3 border-t border-[rgba(0,53,87,0.12)] p-3 dark:border-[rgba(255,255,255,0.08)]">
          {!collapsed ? (
            <>
              <ConnectionStatusDot
                mode={connectionMode}
                showSyncButton={isSheetsMode}
                isSyncing={isSyncing}
                onSync={() => void syncNow()}
                className="w-full"
              />

              {effectiveUser ? (
                <div className="px-1">
                  <p className="truncate text-xs font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                    {effectiveUser.NOMBRE_COMPLETO}
                  </p>
                  <p className="truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                    {formatRoleLabel(effectiveUser.ROL)}
                  </p>
                </div>
              ) : null}

              <UserImpersonationSelect
                authenticatedUser={authenticatedUser}
                users={data.usuarios}
                impersonatedUserId={impersonatedUserId}
                onSelectUser={setImpersonatedUserId}
              />

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] px-2 text-xs font-medium text-[#26292B] transition-colors hover:border-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:border-[#1E7A9E]"
                >
                  {isDark ? (
                    <>
                      <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Claro</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Oscuro</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setPinModalOpen(true)}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] px-2 text-xs font-medium text-[#26292B] transition-colors hover:border-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:border-[#1E7A9E]"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cambiar PIN</span>
                </button>
              </div>

              <button
                type="button"
                onClick={logout}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-transparent px-2 text-xs font-medium text-[#58595B] transition-colors hover:border-[#C62828]/40 hover:text-[#C62828] dark:border-[rgba(255,255,255,0.08)] dark:text-[#94A3B8] dark:hover:text-[#FCA5A5]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
                title={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] text-[#26292B] transition-colors hover:border-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9]"
              >
                {isDark ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setPinModalOpen(true)}
                aria-label="Cambiar PIN"
                title="Cambiar PIN"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] text-[#26292B] transition-colors hover:border-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9]"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={logout}
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] text-[#58595B] transition-colors hover:text-[#C62828] dark:border-[rgba(255,255,255,0.08)] dark:text-[#94A3B8] dark:hover:text-[#FCA5A5]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* CONTENEDOR PRINCIPAL */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* TOPBAR FIJA (64px) */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-6 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <SearchInput
              value={globalSearch}
              onChange={setGlobalSearch}
              placeholder="Buscar unidad, folio o chofer..."
              ariaLabel="Buscador global"
              enableShortcut
              className="max-w-xs"
            />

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
                    className={`rounded-[4px] px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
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
              label="Tipo de Unidad"
              options={TIPO_UNIDAD_OPTIONS}
              selected={selectedTiposUnidad}
              onChange={setSelectedTiposUnidad}
              searchPlaceholder="Filtrar tipo..."
              className="w-52 shrink-0"
            />
          </div>

          {/* CTA Primario Topbar (oculto para Consulta) */}
          {!readOnly ? (
            <button
              type="button"
              onClick={() => setQuickActionOpen(true)}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#176180] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:bg-[#1E7A9E] dark:hover:bg-[#176180] dark:focus-visible:ring-[#1E7A9E]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Registrar movimiento</span>
            </button>
          ) : null}
        </header>

        <RolePreviewBanner
          impersonatedUser={impersonatedUser}
          onExitPreview={() => setImpersonatedUserId(null)}
        />
        <ReadOnlyBanner
          visible={readOnly}
          message={
            sheetsReadOnly
              ? 'Google Sheets — Solo lectura: los datos están sincronizados en vivo pero las modificaciones están bloqueadas por seguridad.'
              : `Modo consulta (${permissions.role}): puedes revisar información y generar reportes PDF/CSV sin modificar registros.`
          }
        />

        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-6">{children}</main>
      </div>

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
