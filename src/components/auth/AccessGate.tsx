import {
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  RefreshCw,
  Sun,
  UserCheck,
} from 'lucide-react';
import { formatRoleLabel } from '../layout/UserImpersonationSelect';

export interface AccessGateUser {
  ID_USUARIO: string;
  NOMBRE_COMPLETO: string;
  EMAIL: string;
  ROL: string;
  ACTIVO: boolean;
  AREA?: string;
}

export interface AccessGateLoginResult {
  ok: boolean;
  error?: string;
}

export interface AccessGateProps {
  appTitle: string;
  appSubtitle: string;
  logoSrc?: string;
  logoAlt?: string;
  users: readonly AccessGateUser[];
  loading?: boolean;
  isRestoringSession?: boolean;
  isSyncing?: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onLogin: (
    identifier: string,
    pin: string,
    rememberDevice: boolean,
  ) => AccessGateLoginResult | Promise<AccessGateLoginResult>;
  onRetryLoad?: () => void | Promise<void>;
  onDemoLogin?: () => void;
  showDevDemo?: boolean;
  emailPlaceholder?: string;
  footerText?: string;
  isAuthenticated?: boolean;
  children?: ReactNode;
}

type AccessInputMode = 'select' | 'email';

export function AccessGate({
  appTitle,
  appSubtitle,
  logoSrc = '/logo-cecasa-c.png',
  logoAlt = 'Logotipo CECASA',
  users,
  loading = false,
  isRestoringSession = false,
  isSyncing = false,
  isDark,
  onToggleTheme,
  onLogin,
  onRetryLoad,
  onDemoLogin,
  showDevDemo = true,
  emailPlaceholder = 'usuario@equipocecasa.com',
  footerText = 'Proyecto CECASA e Impulsora',
  isAuthenticated = false,
  children,
}: AccessGateProps): React.JSX.Element {
  const fieldPrefix = useId();

  const activeUsers = useMemo(
    () =>
      users
        .filter((u) => u.ACTIVO)
        .slice()
        .sort((a, b) =>
          a.NOMBRE_COMPLETO.localeCompare(b.NOMBRE_COMPLETO, 'es-MX', {
            sensitivity: 'base',
          }),
        ),
    [users],
  );

  const [inputMode, setInputMode] = useState<AccessInputMode>('select');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [emailInput, setEmailInput] = useState<string>('');
  const [pinInput, setPinInput] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [rememberDevice, setRememberDevice] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (activeUsers.length === 0) {
      setSelectedUserId('');
      return;
    }
    if (!activeUsers.some((u) => u.ID_USUARIO === selectedUserId)) {
      const preferred =
        activeUsers.find((u) => u.EMAIL.toLowerCase() === 'frivera@equipocecasa.com') ??
        activeUsers[0];
      setSelectedUserId(preferred.ID_USUARIO);
    }
  }, [activeUsers, selectedUserId]);

  if (isAuthenticated && children !== undefined) {
    return <>{children}</>;
  }

  const isFetchingCatalog = loading && activeUsers.length === 0;
  const isCatalogUnavailable = !loading && activeUsers.length === 0;
  const canShowQuickUnlock = showDevDemo && Boolean(onDemoLogin);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (submitting || isFetchingCatalog || isCatalogUnavailable) {
      return;
    }

    setErrorMsg('');

    const identifier = inputMode === 'select' ? selectedUserId : emailInput.trim();
    if (!identifier) {
      setErrorMsg(
        inputMode === 'select'
          ? 'Selecciona un colaborador activo para continuar.'
          : 'Ingresa tu correo corporativo.',
      );
      return;
    }

    if (!pinInput.trim()) {
      setErrorMsg('Ingresa tu PIN de acceso para continuar.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await onLogin(identifier, pinInput, rememberDevice);
      if (!result.ok) {
        setErrorMsg(result.error ?? 'No se pudo iniciar sesión.');
      } else {
        setPinInput('');
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-between bg-[#F6F9FB] px-4 py-8 text-[#26292B] dark:bg-[#0B0F19] dark:text-[#F1F5F9]">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        title={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
        className="fixed top-4 right-4 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] text-[#003557] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826] dark:text-[#F1F5F9] dark:hover:bg-[#192234] dark:focus-visible:ring-[#1E7A9E]"
      >
        {isDark ? (
          <Sun className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      <main className="my-auto w-full max-w-md py-6">
        <section
          aria-label={`Acceso institucional ${appTitle}`}
          className="flex w-full flex-col gap-6 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#FFFFFF] p-6 sm:p-8 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#121826]"
        >
          <div className="flex flex-col items-center gap-3 text-center">
            <img
              src={logoSrc}
              alt={logoAlt}
              className="h-14 w-14 object-contain"
            />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#003557] dark:text-[#F1F5F9]">
                {appTitle}
              </h1>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#58595B] dark:text-[#94A3B8]">
                {appSubtitle}
              </p>
            </div>
          </div>

          {isRestoringSession || isFetchingCatalog ? (
            <div
              role="status"
              className="flex flex-col items-center gap-3 rounded-lg border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] px-4 py-6 text-center dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
            >
              <Loader2
                className="h-6 w-6 animate-spin text-[#003557] dark:text-[#1E7A9E]"
                aria-hidden="true"
              />
              <p className="text-xs font-semibold text-[#003557] dark:text-[#F1F5F9]">
                {isRestoringSession
                  ? 'Restaurando sesión…'
                  : 'Cargando directorio de usuarios…'}
              </p>
            </div>
          ) : isCatalogUnavailable ? (
            <div className="flex flex-col gap-3 rounded-lg border border-[#C62828]/35 bg-[#C62828]/10 p-4 dark:border-[#F87171]/40 dark:bg-[#C62828]/20">
              <div className="flex items-start gap-2.5 text-xs font-medium text-[#C62828] dark:text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>No fue posible cargar el directorio de usuarios.</span>
              </div>
              {onRetryLoad ? (
                <button
                  type="button"
                  onClick={() => {
                    void onRetryLoad();
                  }}
                  disabled={isSyncing}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#176180] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:opacity-60 dark:bg-[#1E7A9E] dark:hover:bg-[#176180] dark:focus-visible:ring-[#1E7A9E]"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isSyncing ? 'Conectando…' : 'Reintentar'}</span>
                </button>
              ) : null}
            </div>
          ) : (
            <form
              className="flex flex-col gap-4"
              noValidate
              onSubmit={(event) => {
                void handleSubmit(event);
              }}
            >
              <div
                role="tablist"
                aria-label="Método de identificación"
                className="grid grid-cols-2 gap-1 rounded-xl border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] p-1 dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === 'select'}
                  onClick={() => {
                    setInputMode('select');
                    setErrorMsg('');
                  }}
                  className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                    inputMode === 'select'
                      ? 'bg-[#FFFFFF] text-[#003557] dark:bg-[#1E7A9E] dark:text-white'
                      : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Seleccionar usuario</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === 'email'}
                  onClick={() => {
                    setInputMode('email');
                    setErrorMsg('');
                  }}
                  className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:focus-visible:ring-[#1E7A9E] ${
                    inputMode === 'email'
                      ? 'bg-[#FFFFFF] text-[#003557] dark:bg-[#1E7A9E] dark:text-white'
                      : 'text-[#58595B] hover:text-[#26292B] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Correo corporativo</span>
                </button>
              </div>

              {inputMode === 'select' ? (
                <div>
                  <label
                    htmlFor={`${fieldPrefix}-usuario`}
                    className="mb-1.5 block text-xs font-semibold text-[#58595B] dark:text-[#94A3B8]"
                  >
                    Colaborador CECASA
                  </label>
                  <select
                    id={`${fieldPrefix}-usuario`}
                    value={selectedUserId}
                    onChange={(event) => {
                      setSelectedUserId(event.target.value);
                      setErrorMsg('');
                    }}
                    required
                    className="h-10 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 text-sm text-[#26292B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:focus-visible:ring-[#1E7A9E]"
                  >
                    {activeUsers.map((user) => (
                      <option key={user.ID_USUARIO} value={user.ID_USUARIO}>
                        {user.NOMBRE_COMPLETO} · {formatRoleLabel(user.ROL)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor={`${fieldPrefix}-email`}
                    className="mb-1.5 block text-xs font-semibold text-[#58595B] dark:text-[#94A3B8]"
                  >
                    Correo corporativo
                  </label>
                  <input
                    id={`${fieldPrefix}-email`}
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(event) => {
                      setEmailInput(event.target.value);
                      setErrorMsg('');
                    }}
                    placeholder={emailPlaceholder}
                    required
                    className="h-10 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] px-3 text-sm text-[#26292B] placeholder:text-[#58595B]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/60 dark:focus-visible:ring-[#1E7A9E]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor={`${fieldPrefix}-pin`}
                  className="mb-1.5 block text-xs font-semibold text-[#58595B] dark:text-[#94A3B8]"
                >
                  PIN de acceso (4–6 dígitos)
                </label>
                <div className="relative">
                  <KeyRound
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#58595B] dark:text-[#94A3B8]"
                  />
                  <input
                    id={`${fieldPrefix}-pin`}
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="current-password"
                    maxLength={6}
                    value={pinInput}
                    onChange={(event) => {
                      setPinInput(event.target.value.replace(/\D/g, '').slice(0, 6));
                      setErrorMsg('');
                    }}
                    placeholder="Ingresa tu PIN (demo: 1234)"
                    required
                    className="h-10 w-full rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#F6F9FB] pr-10 pl-9 text-sm tabular-nums tracking-[0.2em] text-[#26292B] placeholder:tracking-normal placeholder:text-[#58595B]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8]/60 dark:focus-visible:ring-[#1E7A9E]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? 'Ocultar PIN' : 'Ver PIN'}
                    className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[4px] text-[#58595B] transition-colors hover:bg-[#EDF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:text-[#94A3B8] dark:hover:bg-[#121826] dark:focus-visible:ring-[#1E7A9E]"
                  >
                    {showPin ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-[#58595B] dark:text-[#94A3B8]">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(event) => setRememberDevice(event.target.checked)}
                  className="h-4 w-4 rounded-[4px] border-[rgba(0,53,87,0.3)] text-[#003557] focus-visible:ring-[#176180]"
                />
                <span>Recordar sesión en este dispositivo</span>
              </label>

              {errorMsg ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[4px] border border-[#C62828]/35 bg-[#C62828]/10 px-3 py-2 text-xs font-medium text-[#C62828] dark:border-[#F87171]/40 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[4px] bg-[#003557] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#176180] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] disabled:opacity-60 dark:bg-[#1E7A9E] dark:hover:bg-[#176180] dark:focus-visible:ring-[#1E7A9E]"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Ingresando…' : 'Ingresar al sistema'}</span>
              </button>

              {canShowQuickUnlock && onDemoLogin ? (
                <button
                  type="button"
                  onClick={onDemoLogin}
                  className="inline-flex h-10 w-full items-center justify-center rounded-[4px] border border-[rgba(0,53,87,0.12)] bg-[#EDF4F8] px-3 text-xs font-semibold text-[#003557] transition-colors hover:border-[#176180] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176180] dark:border-[rgba(255,255,255,0.08)] dark:bg-[#192234] dark:text-[#F1F5F9] dark:focus-visible:ring-[#1E7A9E]"
                >
                  Desbloqueo rápido local (Ing. Felipe Rivera)
                </button>
              ) : null}
            </form>
          )}
        </section>
      </main>

      <footer className="text-center text-xs text-[#58595B] dark:text-[#94A3B8]">
        {footerText}
      </footer>
    </div>
  );
}
