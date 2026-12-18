import { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  FileText,
  Fuel,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Moon,
  MoreHorizontal,
  Settings,
  Sun,
  Truck,
  X,
} from 'lucide-react';
import { getRolePermissions, type RolePermissions } from '../../constants/catalogs';
import {
  AppSwitcher,
  formatRoleLabel,
  UserImpersonationSelect,
  type ImpersonatableUser,
  type ThemeMode,
} from '../../kit';
import type { UsuarioSistema } from '../../types';

interface MobileTabItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  isVisible: (perms: RolePermissions) => boolean;
}

const PRIMARY_MOBILE_TABS: readonly MobileTabItem[] = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard, isVisible: (p) => p.canAccessInicio },
  { to: '/flotilla', label: 'Flotilla', icon: Truck, isVisible: (p) => p.canAccessFlotilla },
  { to: '/operacion', label: 'Operación', icon: Fuel, isVisible: (p) => p.canAccessOperacion },
  { to: '/tco', label: 'TCO', icon: BarChart3, isVisible: (p) => p.canAccessTco },
];

const SECONDARY_MOBILE_ITEMS: readonly MobileTabItem[] = [
  { to: '/reportes', label: 'Reportes PDF', icon: FileText, isVisible: (p) => p.canAccessReportes },
  { to: '/administracion', label: 'Administración', icon: Settings, isVisible: (p) => p.canAccessAdmin },
];

export interface MobileBottomNavProps {
  permissions: RolePermissions;
  effectiveUser: UsuarioSistema | null;
  userInitials: string;
  impersonationAuthUser: ImpersonatableUser | null;
  canImpersonate: boolean;
  users: UsuarioSistema[];
  impersonatedUserId: string | null;
  onSelectImpersonatedUser: (userId: string | null) => void;
  theme: ThemeMode;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenChangePin: () => void;
  onLogout: () => void;
}

export function MobileBottomNav({
  permissions,
  effectiveUser,
  userInitials,
  impersonationAuthUser,
  canImpersonate,
  users,
  impersonatedUserId,
  onSelectImpersonatedUser,
  theme,
  isDark,
  onToggleTheme,
  onOpenChangePin,
  onLogout,
}: MobileBottomNavProps): React.JSX.Element {
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState<boolean>(false);

  const visiblePrimaryTabs = useMemo(
    () => PRIMARY_MOBILE_TABS.filter((item) => item.isVisible(permissions)),
    [permissions],
  );

  const visibleSecondaryItems = useMemo(
    () => SECONDARY_MOBILE_ITEMS.filter((item) => item.isVisible(permissions)),
    [permissions],
  );

  const isSecondaryRouteActive = visibleSecondaryItems.some((item) => pathname === item.to);

  useEffect(() => {
    if (!moreOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moreOpen]);

  return (
    <>
      {/* Barra de navegación inferior fija en < lg */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(0,53,87,0.12)] bg-[#FFFFFF]/95 backdrop-blur pb-safe lg:hidden dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]/95"
      >
        <div className="flex h-16 items-stretch justify-around px-1">
          {visiblePrimaryTabs.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                    isActive
                      ? 'text-[#003557] dark:text-[#38BDF8]'
                      : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`inline-flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                        isActive ? 'bg-[#EDF4F8] dark:bg-[#192234]' : ''
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="max-w-full truncate leading-none">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            aria-label="Más opciones"
            className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
              moreOpen || isSecondaryRouteActive
                ? 'text-[#003557] dark:text-[#38BDF8]'
                : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <span
              className={`inline-flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                moreOpen || isSecondaryRouteActive ? 'bg-[#EDF4F8] dark:bg-[#192234]' : ''
              }`}
            >
              <MoreHorizontal className="h-[18px] w-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="max-w-full truncate leading-none">Más</span>
          </button>
        </div>
      </nav>

      {/* Hoja inferior "Más" en < lg */}
      {moreOpen ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-[#0B0F19]/60 lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Más opciones y cuenta"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[85dvh] w-full overflow-y-auto overscroll-contain rounded-t-xl border-t border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-4 pb-safe dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]"
          >
            {/* Encabezado con usuario y cierre */}
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[rgba(0,53,87,0.12)] pb-3 dark:border-[rgba(255,255,255,0.08)]">
              <div className="flex min-w-0 items-center gap-2.5">
                {effectiveUser ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#176180] text-xs font-bold text-white dark:bg-[#1E7A9E]"
                    >
                      {userInitials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#003557] dark:text-[#F1F5F9]">
                        {effectiveUser.NOMBRE_COMPLETO}
                      </p>
                      <p className="truncate text-xs font-medium text-[#176180] dark:text-[#38BDF8]">
                        {formatRoleLabel(effectiveUser.ROL)}
                      </p>
                    </div>
                  </>
                ) : (
                  <p className="text-sm font-semibold text-[#003557] dark:text-[#F1F5F9]">
                    Más opciones
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Cerrar menú"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#0B0F19] dark:focus-visible:ring-[#1E7A9E]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* AppSwitcher filtrado por usuario efectivo */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#58595B] dark:text-[#94A3B8]">
                  Ecosistema CECASA
                </p>
                <AppSwitcher
                  currentAppId="maquinaria-cecasa"
                  collapsed={false}
                  currentTheme={theme}
                  currentUserEmail={effectiveUser?.EMAIL}
                  isAdmin={Boolean(
                    effectiveUser && getRolePermissions(effectiveUser.ROL).canImpersonate,
                  )}
                />
              </div>

              {/* Accesos secundarios según rol */}
              {visibleSecondaryItems.length > 0 ? (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#58595B] dark:text-[#94A3B8]">
                    Módulos adicionales
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {visibleSecondaryItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setMoreOpen(false)}
                          className={({ isActive }) =>
                            `flex min-h-[44px] items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                              isActive
                                ? 'border-[#003557] bg-[#003557] text-white dark:border-[#1E7A9E] dark:bg-[#1E7A9E] dark:text-white'
                                : 'border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] text-[#26292B] hover:bg-[#EDF4F8] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#0B0F19]'
                            }`
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Vista previa (solo Administrador) */}
              {canImpersonate && impersonationAuthUser ? (
                <div className="rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] p-3 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]">
                  <UserImpersonationSelect
                    authenticatedUser={impersonationAuthUser}
                    users={users}
                    impersonatedUserId={impersonatedUserId}
                    onSelectUser={(nextId) => {
                      onSelectImpersonatedUser(nextId);
                      setMoreOpen(false);
                    }}
                    label="Vista previa"
                  />
                </div>
              ) : null}

              {/* Acciones de cuenta y preferencia */}
              <div className="grid grid-cols-1 gap-2 border-t border-[rgba(0,53,87,0.12)] pt-3 dark:border-[rgba(255,255,255,0.08)]">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenChangePin();
                  }}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 text-sm font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#0B0F19] dark:focus-visible:ring-[#1E7A9E]"
                >
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Cambiar mi PIN</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 text-sm font-semibold text-[#26292B] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#0B0F19] dark:focus-visible:ring-[#1E7A9E]"
                >
                  {isDark ? (
                    <>
                      <Sun className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                      <span>Activar modo claro</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-4 w-4 shrink-0 text-[#003557]" aria-hidden="true" />
                      <span>Activar modo oscuro</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onLogout();
                  }}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-[#C62828]/30 bg-[#C62828]/5 px-3 text-sm font-semibold text-[#C62828] transition-colors hover:bg-[#C62828]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C62828] dark:border-[#C62828]/40 dark:bg-[#C62828]/15 dark:text-[#FCA5A5] dark:hover:bg-[#C62828]/25"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
