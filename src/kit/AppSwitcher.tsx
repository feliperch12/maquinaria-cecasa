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
import type { EcosystemApp, EcosystemConfig } from './types/ecosystem';
import {
  buildAppUrlWithTheme,
  detectActiveTheme,
  type ThemeMode,
} from './theme/useCecasaTheme';

export const DEFAULT_REGISTRY_URL = '/apps.json';
export const FALLBACK_REGISTRY_URL = 'https://ecosistema-cecasa.vercel.app/apps.json';
export const ECOSYSTEM_CACHE_KEY = 'cecasa_ecosystem_apps_v1';
export const ECOSYSTEM_CACHE_TTL_MS = 15 * 60 * 1000;

export const FALLBACK_APPS: EcosystemApp[] = [
  {
    id: 'gestion-cecasa',
    name: 'Gestión CECASA',
    subtitle: 'Seguimiento Ejecutivo y Tareas',
    url: '/gestion/',
    icon: 'CheckSquare',
    status: 'active',
    accent: '#176180',
    allowedEmailHashes: [
      '57fbdc0e863870be08c485cd845800d59123453d9617f7a75975bab50ba37453',
      '2b1f3bd6b76a16bb3f4a0b4b049c630a15e38929556506750302fe49be1416dc',
      'e27e7fdca627c1d06ba4aaf1bea245ae2dc5b0c675ae88b93e3ef00c8d8f5827',
      '84c6d422c3f65b95429c59a5dfc28a9f4c9e273ea34059deff3504410706b28c',
      '1a6976c042dee066582b80dd9f2223bbca1c04d32947f9e7454eb6f3a8e84e01',
      '0180a1a78a046a4f8d688d5876aeebc3da4305e4cca3f4e30c5b10503b10b45f',
      '8b39ac07b1e64d7509fb183e3078c3aff308a998a35eea4e63e32ac0217e0522',
      '59ac48405b41a7a7a906201a0c7b61d8f3c4d830d800f00bbd4b0d0a5dee7334',
      'b6db364fc9fd58daa3aebf3bc7b42c7b93da667b55b84d7b631e8707e329fdf5',
      'ab56b5d36baad47f1d634bc4c433ffb71c0090be89f7c001b8285dd41158bed2',
    ],
  },
  {
    id: 'imss-cecasa',
    name: 'IMSS CECASA',
    subtitle: 'Control SIROC y SUA',
    url: '/imss/',
    icon: 'ShieldCheck',
    status: 'active',
    accent: '#499443',
    allowedEmailHashes: [
      '84c6d422c3f65b95429c59a5dfc28a9f4c9e273ea34059deff3504410706b28c',
      '8b39ac07b1e64d7509fb183e3078c3aff308a998a35eea4e63e32ac0217e0522',
      'e27e7fdca627c1d06ba4aaf1bea245ae2dc5b0c675ae88b93e3ef00c8d8f5827',
      '2b1f3bd6b76a16bb3f4a0b4b049c630a15e38929556506750302fe49be1416dc',
      'b6db364fc9fd58daa3aebf3bc7b42c7b93da667b55b84d7b631e8707e329fdf5',
    ],
  },
  {
    id: 'control-cecasa',
    name: 'Control CECASA',
    subtitle: 'Control de Obra y Destajos',
    url: '',
    icon: 'HardHat',
    status: 'coming_soon',
    accent: '#D97706',
    allowedEmailHashes: [
      'e27e7fdca627c1d06ba4aaf1bea245ae2dc5b0c675ae88b93e3ef00c8d8f5827',
      'b6db364fc9fd58daa3aebf3bc7b42c7b93da667b55b84d7b631e8707e329fdf5',
    ],
  },
  {
    id: 'maquinaria-cecasa',
    name: 'Maquinaria CECASA',
    subtitle: 'Flotilla y Mantenimiento',
    url: '/maquinaria/',
    icon: 'Truck',
    status: 'active',
    accent: '#003557',
    allowedEmailHashes: [
      'b6db364fc9fd58daa3aebf3bc7b42c7b93da667b55b84d7b631e8707e329fdf5',
      'e27e7fdca627c1d06ba4aaf1bea245ae2dc5b0c675ae88b93e3ef00c8d8f5827',
      '84c6d422c3f65b95429c59a5dfc28a9f4c9e273ea34059deff3504410706b28c',
      '8b39ac07b1e64d7509fb183e3078c3aff308a998a35eea4e63e32ac0217e0522',
    ],
  },
];

export const FALLBACK_ECOSYSTEM_CONFIG: EcosystemConfig = {
  version: '1.3.1',
  updatedAt: '2026-12-17',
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
  currentUserEmail?: string | null;
  isAdmin?: boolean;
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
    typeof value.accent === 'string' &&
    (value.allowedEmailHashes === undefined ||
      (Array.isArray(value.allowedEmailHashes) &&
        value.allowedEmailHashes.every((item) => typeof item === 'string')))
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
    // Ignora errores de almacenamiento restringido o cuota llena.
  }
}

export async function loadEcosystemConfig(
  registryUrl: string = DEFAULT_REGISTRY_URL,
): Promise<EcosystemConfig> {
  const cached = readCachedPayload(registryUrl);
  if (cached && Date.now() - cached.cachedAt < ECOSYSTEM_CACHE_TTL_MS) {
    return cached.data;
  }

  const candidateUrls =
    registryUrl === DEFAULT_REGISTRY_URL
      ? [registryUrl, FALLBACK_REGISTRY_URL]
      : [registryUrl];

  for (const candidateUrl of candidateUrls) {
    try {
      const response = await fetch(candidateUrl, {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        continue;
      }

      const parsed: unknown = await response.json();
      if (!isValidEcosystemConfig(parsed)) {
        continue;
      }

      writeCachedPayload(registryUrl, parsed);
      return parsed;
    } catch {
      // Intentar siguiente origen o respaldo.
    }
  }

  return cached ? cached.data : FALLBACK_ECOSYSTEM_CONFIG;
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

export async function hashEmailSha256(email: string): Promise<string | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    return null;
  }

  try {
    const encoded = new TextEncoder().encode(normalized);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    const bytes = new Uint8Array(digest);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

export function filterVisibleApps(
  apps: readonly EcosystemApp[],
  currentAppId: string,
  userEmailHash: string | null,
  isAdmin = false,
): EcosystemApp[] {
  if (isAdmin) {
    return apps.slice();
  }

  return apps.filter((app) => {
    if (app.id === currentAppId) {
      return true;
    }
    if (app.status !== 'active') {
      return false;
    }
    if (!userEmailHash || !Array.isArray(app.allowedEmailHashes)) {
      return false;
    }
    return app.allowedEmailHashes.some((hash) => hash.toLowerCase() === userEmailHash);
  });
}

export function AppSwitcher({
  currentAppId,
  collapsed = false,
  registryUrl = DEFAULT_REGISTRY_URL,
  currentTheme,
  currentUserEmail,
  isAdmin = false,
}: AppSwitcherProps): React.JSX.Element {
  const [config, setConfig] = useState<EcosystemConfig>(FALLBACK_ECOSYSTEM_CONFIG);
  const [open, setOpen] = useState<boolean>(false);
  const [userEmailHash, setUserEmailHash] = useState<string | null>(null);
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
    let active = true;
    const normalized = (currentUserEmail ?? '').trim().toLowerCase();

    if (!normalized || isAdmin) {
      setUserEmailHash(null);
      return () => {
        active = false;
      };
    }

    void hashEmailSha256(normalized).then((hash) => {
      if (active) {
        setUserEmailHash(hash);
      }
    });

    return () => {
      active = false;
    };
  }, [currentUserEmail, isAdmin]);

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
    config.apps[0] ??
    FALLBACK_APPS[0];

  const visibleApps = filterVisibleApps(config.apps, currentAppId, userEmailHash, isAdmin);
  const hasMultipleApps = visibleApps.length > 1;

  useEffect(() => {
    if (!hasMultipleApps && open) {
      setOpen(false);
    }
  }, [hasMultipleApps, open]);

  const activeTheme = currentTheme ?? detectActiveTheme();

  const menuPositionClass = collapsed
    ? 'left-full top-0 ml-2 w-72'
    : 'left-0 top-full mt-1.5 w-full min-w-[260px]';

  const headerContent = collapsed ? (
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
          <span className="block truncate text-sm font-semibold leading-tight text-[#26292B] dark:text-[#F1F5F9]">
            {currentApp.name}
          </span>
          <span className="block truncate text-[11px] font-medium leading-tight text-[#58595B] dark:text-[#94A3B8]">
            {currentApp.subtitle}
          </span>
        </span>
      </span>
      {hasMultipleApps ? (
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#58595B] transition-transform dark:text-[#94A3B8] ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      ) : null}
    </>
  );

  return (
    <div
      ref={containerRef}
      className={collapsed ? 'relative inline-flex' : 'relative w-full'}
    >
      {hasMultipleApps ? (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={`Cambiar aplicación del ecosistema (${currentApp.name})`}
          title={collapsed ? `${currentApp.name} — Cambiar aplicación` : undefined}
          className={
            collapsed
              ? 'flex h-10 w-10 items-center justify-center rounded-lg border border-[#003557]/15 bg-[#FFFFFF] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#F1F5F9] dark:hover:bg-[#192234] dark:focus-visible:ring-[#1E7A9E]'
              : 'flex w-full items-center justify-between gap-2.5 rounded-lg border border-[#003557]/15 bg-[#FFFFFF] px-3 py-2 text-left transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:hover:bg-[#192234] dark:focus-visible:ring-[#1E7A9E]'
          }
        >
          {headerContent}
        </button>
      ) : (
        <div
          title={collapsed ? currentApp.name : undefined}
          className={
            collapsed
              ? 'flex h-10 w-10 items-center justify-center rounded-lg border border-[#003557]/15 bg-[#FFFFFF] text-[#003557] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#F1F5F9]'
              : 'flex w-full items-center justify-between gap-2.5 rounded-lg border border-[#003557]/15 bg-[#FFFFFF] px-3 py-2 text-left dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]'
          }
        >
          {headerContent}
        </div>
      )}

      {open && hasMultipleApps && (
        <div
          role="menu"
          aria-label="Aplicaciones del Ecosistema CECASA"
          className={`absolute z-50 rounded-xl border border-[#003557]/15 bg-[#FFFFFF] p-2 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] ${menuPositionClass}`}
        >
          <div className="flex items-center justify-between border-b border-[#003557]/10 px-2.5 pb-2 pt-1 dark:border-[rgba(255,255,255,0.08)]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#58595B] dark:text-[#94A3B8]">
              Ecosistema CECASA
            </span>
          </div>

          <ul className="mt-1.5 space-y-1">
            {visibleApps.map((app) => {
              const isCurrent = app.id === currentAppId;
              const isComingSoon = app.status === 'coming_soon' || !app.url;

              if (isCurrent) {
                return (
                  <li key={app.id} role="none">
                    <div
                      role="menuitem"
                      aria-current="page"
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#003557]/15 bg-[#EDF4F8] px-2.5 py-2 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-white"
                          style={{ backgroundColor: app.accent }}
                        >
                          {renderEcosystemIcon(app.icon, 'h-4 w-4')}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#003557] dark:text-[#F1F5F9]">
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
                          <p className="truncate text-sm font-medium text-[#26292B] dark:text-[#F1F5F9]">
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
                    target="_self"
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 py-2 transition-colors hover:border-[#003557]/12 hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:hover:border-[rgba(255,255,255,0.08)] dark:hover:bg-[#192234] dark:focus-visible:ring-[#1E7A9E]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-white"
                        style={{ backgroundColor: app.accent }}
                      >
                        {renderEcosystemIcon(app.icon, 'h-4 w-4')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#26292B] dark:text-[#F1F5F9]">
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
