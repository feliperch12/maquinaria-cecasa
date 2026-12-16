import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckSquare,
  ChevronDown,
  HardHat,
  LayoutGrid,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  buildAppUrlWithTheme,
  detectActiveTheme,
  type ThemeMode,
} from '../../hooks/useCecasaTheme';
import type { EcosystemApp, EcosystemConfig } from '../../types/ecosystem';

export const DEFAULT_REGISTRY_URL = 'https://ecosistema-cecasa.vercel.app/apps.json';
export const ECOSYSTEM_CACHE_KEY = 'cecasa_ecosystem_apps_v1';
export const ECOSYSTEM_CACHE_TTL_MS = 15 * 60 * 1000;

export const FALLBACK_APPS: EcosystemApp[] = [
  {
    id: 'gestion-cecasa',
    name: 'Gestión CECASA',
    subtitle: 'Seguimiento Ejecutivo y Tareas',
    url: 'https://gestion-cecasa.vercel.app',
    icon: 'CheckSquare',
    status: 'active',
    accent: '#176180',
  },
  {
    id: 'imss-cecasa',
    name: 'IMSS CECASA',
    subtitle: 'Control SIROC y SUA',
    url: 'https://imss-cecasa.vercel.app',
    icon: 'ShieldCheck',
    status: 'active',
    accent: '#499443',
  },
  {
    id: 'control-cecasa',
    name: 'Control CECASA',
    subtitle: 'Control de Obra y Destajos',
    url: '',
    icon: 'HardHat',
    status: 'coming_soon',
    accent: '#D97706',
  },
  {
    id: 'maquinaria-cecasa',
    name: 'Maquinaria CECASA',
    subtitle: 'Flotilla y Mantenimiento',
    url: '',
    icon: 'Truck',
    status: 'active',
    accent: '#1E7A9E',
  },
];

export const FALLBACK_ECOSYSTEM_CONFIG: EcosystemConfig = {
  version: '1.3.0',
  updatedAt: '2026-12-16',
  apps: FALLBACK_APPS,
};

interface CachedEcosystemPayload {
  cachedAt: number;
  registryUrl: string;
  data: EcosystemConfig;
}

export interface AppSwitcherProps {
  currentAppId: string;
  collapsed?: boolean;
  registryUrl?: string;
  currentTheme?: ThemeMode;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidEcosystemApp(value: unknown): value is EcosystemApp {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    typeof value.subtitle === 'string' &&
    typeof value.url === 'string' &&
    typeof value.icon === 'string' &&
    (value.status === 'active' || value.status === 'coming_soon') &&
    typeof value.accent === 'string'
  );
}

export function isValidEcosystemConfig(value: unknown): value is EcosystemConfig {
  if (!isRecord(value)) {
    return false;
  }

  if (
    typeof value.version !== 'string' ||
    typeof value.updatedAt !== 'string' ||
    !Array.isArray(value.apps) ||
    value.apps.length === 0
  ) {
    return false;
  }

  return value.apps.every(isValidEcosystemApp);
}

function readCachedPayload(registryUrl: string): CachedEcosystemPayload | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }

    const raw = window.localStorage.getItem(ECOSYSTEM_CACHE_KEY);
    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return null;
    }

    if (
      typeof parsed.cachedAt !== 'number' ||
      typeof parsed.registryUrl !== 'string' ||
      parsed.registryUrl !== registryUrl ||
      !isValidEcosystemConfig(parsed.data)
    ) {
      return null;
    }

    return {
      cachedAt: parsed.cachedAt,
      registryUrl: parsed.registryUrl,
      data: parsed.data,
    };
  } catch {
    return null;
  }
}

function writeCachedPayload(registryUrl: string, data: EcosystemConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    const payload: CachedEcosystemPayload = {
      cachedAt: Date.now(),
      registryUrl,
      data,
    };

    window.localStorage.setItem(ECOSYSTEM_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignorar errores de almacenamiento restringido.
  }
}

export async function loadEcosystemConfig(
  registryUrl: string = DEFAULT_REGISTRY_URL,
): Promise<EcosystemConfig> {
  const cached = readCachedPayload(registryUrl);
  if (cached && Date.now() - cached.cachedAt < ECOSYSTEM_CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const response = await fetch(registryUrl, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      return cached ? cached.data : FALLBACK_ECOSYSTEM_CONFIG;
    }

    const parsed: unknown = await response.json();
    if (!isValidEcosystemConfig(parsed)) {
      return cached ? cached.data : FALLBACK_ECOSYSTEM_CONFIG;
    }

    writeCachedPayload(registryUrl, parsed);
    return parsed;
  } catch {
    return cached ? cached.data : FALLBACK_ECOSYSTEM_CONFIG;
  }
}

export function renderEcosystemIcon(iconName: string, className = 'h-4 w-4'): React.JSX.Element {
  switch (iconName) {
    case 'CheckSquare':
      return <CheckSquare className={className} aria-hidden="true" />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'HardHat':
      return <HardHat className={className} aria-hidden="true" />;
    case 'Truck':
      return <Truck className={className} aria-hidden="true" />;
    default:
      return <LayoutGrid className={className} aria-hidden="true" />;
  }
}

export function AppSwitcher({
  currentAppId,
  collapsed = false,
  registryUrl = DEFAULT_REGISTRY_URL,
  currentTheme,
}: AppSwitcherProps): React.JSX.Element {
  const [config, setConfig] = useState<EcosystemConfig>(FALLBACK_ECOSYSTEM_CONFIG);
  const [open, setOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    void loadEcosystemConfig(registryUrl).then((loaded) => {
      if (active) {
        setConfig(loaded);
      }
    });

    return () => {
      active = false;
    };
  }, [registryUrl]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const currentApp =
    config.apps.find((app) => app.id === currentAppId) ??
    FALLBACK_APPS.find((app) => app.id === currentAppId) ??
    config.apps[0] ??
    FALLBACK_APPS[0];

  const activeTheme = currentTheme ?? detectActiveTheme();

  const menuPositionClass = collapsed
    ? 'left-full top-0 ml-2 w-72'
    : 'left-0 top-full mt-1.5 w-full min-w-[260px]';

  return (
    <div
      ref={containerRef}
      className={collapsed ? 'relative inline-flex' : 'relative w-full'}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Cambiar aplicación del ecosistema (${currentApp.name})`}
        title={collapsed ? `${currentApp.name} — Cambiar aplicación` : undefined}
        className={
          collapsed
            ? 'flex h-10 w-10 items-center justify-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:hover:bg-[#121826] dark:focus-visible:ring-[#1E7A9E]'
            : 'flex w-full items-center justify-between gap-2.5 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] px-3 py-2 text-left transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:hover:bg-[#121826] dark:focus-visible:ring-[#1E7A9E]'
        }
      >
        {collapsed ? (
          <span
            className="flex h-7 w-7 items-center justify-center rounded-[4px] text-white"
            style={{ backgroundColor: currentApp.accent }}
          >
            {renderEcosystemIcon(currentApp.icon, 'h-4 w-4')}
          </span>
        ) : (
          <>
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] text-white"
                style={{ backgroundColor: currentApp.accent }}
              >
                {renderEcosystemIcon(currentApp.icon, 'h-4 w-4')}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold leading-tight text-[#26292B] dark:text-[#F1F5F9]">
                  {currentApp.name}
                </span>
                <span className="block truncate text-[11px] font-medium leading-tight text-[#58595B] dark:text-[#94A3B8]">
                  Ecosistema CECASA
                </span>
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#58595B] transition-transform dark:text-[#94A3B8] ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Aplicaciones del Ecosistema CECASA"
          className={`absolute z-50 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-2 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] ${menuPositionClass}`}
        >
          <div className="flex items-center justify-between border-b border-[rgba(0,53,87,0.1)] px-2.5 pb-2 pt-1 dark:border-[rgba(255,255,255,0.08)]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#58595B] dark:text-[#94A3B8]">
              Ecosistema CECASA
            </span>
          </div>

          <ul className="mt-1.5 space-y-1">
            {config.apps.map((app) => {
              const isCurrent = app.id === currentAppId;
              const isComingSoon = app.status === 'coming_soon' || !app.url;

              if (isCurrent) {
                return (
                  <li key={app.id} role="none">
                    <div
                      role="menuitem"
                      aria-current="page"
                      className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] px-2.5 py-2 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-white"
                          style={{ backgroundColor: app.accent }}
                        >
                          {renderEcosystemIcon(app.icon, 'h-4 w-4')}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#003557] dark:text-[#F1F5F9]">
                            {app.name}
                          </p>
                          <p className="truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                            {app.subtitle}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#003557] px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-[#1E7A9E]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Actual
                      </span>
                    </div>
                  </li>
                );
              }

              if (isComingSoon) {
                return (
                  <li key={app.id} role="none">
                    <div
                      role="menuitem"
                      aria-disabled="true"
                      className="flex cursor-not-allowed items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 py-2 opacity-65"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-white"
                          style={{ backgroundColor: app.accent }}
                        >
                          {renderEcosystemIcon(app.icon, 'h-4 w-4')}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-[#26292B] dark:text-[#F1F5F9]">
                            {app.name}
                          </p>
                          <p className="truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                            {app.subtitle}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#D97706]/30 bg-[#D97706]/10 px-2 py-0.5 text-[10px] font-semibold text-[#D97706]">
                        Próximamente
                      </span>
                    </div>
                  </li>
                );
              }

              return (
                <li key={app.id} role="none">
                  <a
                    role="menuitem"
                    href={buildAppUrlWithTheme(app.url, activeTheme)}
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 py-2 transition-colors hover:border-[rgba(0,53,87,0.12)] hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:hover:border-[rgba(255,255,255,0.08)] dark:hover:bg-[#192234] dark:focus-visible:ring-[#1E7A9E]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-white"
                        style={{ backgroundColor: app.accent }}
                      >
                        {renderEcosystemIcon(app.icon, 'h-4 w-4')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[#26292B] dark:text-[#F1F5F9]">
                          {app.name}
                        </p>
                        <p className="truncate text-[11px] text-[#58595B] dark:text-[#94A3B8]">
                          {app.subtitle}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-[#58595B] transition-colors group-hover:text-[#003557] dark:text-[#94A3B8] dark:group-hover:text-[#F1F5F9]"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
