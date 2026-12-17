export const PIN_REGEX = /^\d{4,6}$/;
export const DEFAULT_AUTH_LOCAL_KEY = 'cecasa_auth_user_v2';
export const DEFAULT_AUTH_SESSION_KEY = 'cecasa_auth_session_v2';

export interface AuthSessionUser {
  ID_USUARIO: string;
  ACTIVO: boolean;
  PIN_ACCESO?: string;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface AuthStorageKeys {
  localKey?: string;
  sessionKey?: string;
  legacyLocalKeys?: readonly string[];
  legacySessionKeys?: readonly string[];
}

export interface StoredAuthSession {
  userId: string;
  credentialSeal: string;
  storage: 'local' | 'session';
  createdAt?: string;
}

export type AuthSessionValidationReason =
  | 'ok'
  | 'loading'
  | 'none'
  | 'inactive'
  | 'pin_changed';

export interface AuthSessionValidationResult<T extends AuthSessionUser = AuthSessionUser> {
  valid: boolean;
  user: T | null;
  reason: AuthSessionValidationReason;
}

export type PinChangeValidationResult =
  | { ok: true; newPin: string }
  | { ok: false; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveStorageKeys(keys?: AuthStorageKeys): {
  localKey: string;
  sessionKey: string;
  legacyLocalKeys: readonly string[];
  legacySessionKeys: readonly string[];
} {
  return {
    localKey: keys?.localKey ?? DEFAULT_AUTH_LOCAL_KEY,
    sessionKey: keys?.sessionKey ?? DEFAULT_AUTH_SESSION_KEY,
    legacyLocalKeys: keys?.legacyLocalKeys ?? ['cecasa_auth_user_v1'],
    legacySessionKeys: keys?.legacySessionKeys ?? ['cecasa_auth_session_v1'],
  };
}

function getSafeStorage(kind: 'localStorage' | 'sessionStorage'): StorageLike | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const storage = window[kind];
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function' ||
      typeof storage.removeItem !== 'function'
    ) {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

/**
 * Genera un sello determinístico ligado al ID_USUARIO y PIN efectivo mediante FNV-1a de 32 bits.
 * Si el PIN cambia en el catálogo, el sello deja de coincidir e invalida sesiones abiertas.
 */
export function computeCredentialSeal(
  user: Pick<AuthSessionUser, 'ID_USUARIO' | 'PIN_ACCESO'>,
  fallbackPin = '',
): string {
  const effectivePin = (user.PIN_ACCESO ?? '').trim() || fallbackPin.trim();
  const raw = `${user.ID_USUARIO.trim()}|${effectivePin}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `v2:${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function createAuthSession(
  user: Pick<AuthSessionUser, 'ID_USUARIO' | 'PIN_ACCESO'>,
  rememberDevice: boolean,
  fallbackPin = '',
): StoredAuthSession {
  return {
    userId: user.ID_USUARIO.trim(),
    credentialSeal: computeCredentialSeal(user, fallbackPin),
    storage: rememberDevice ? 'local' : 'session',
    createdAt: new Date().toISOString(),
  };
}

export function serializeAuthSession(session: StoredAuthSession): string {
  return JSON.stringify({
    userId: session.userId,
    credentialSeal: session.credentialSeal,
    createdAt: session.createdAt,
  });
}

export function parseAuthSession(
  raw: string | null,
  storage: 'local' | 'session',
): StoredAuthSession | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return null;
    }

    const userId = typeof parsed.userId === 'string' ? parsed.userId.trim() : '';
    const credentialSeal =
      typeof parsed.credentialSeal === 'string' ? parsed.credentialSeal.trim() : '';
    const createdAt =
      typeof parsed.createdAt === 'string' && parsed.createdAt.trim().length > 0
        ? parsed.createdAt.trim()
        : undefined;

    if (!userId || !credentialSeal) {
      return null;
    }

    return {
      userId,
      credentialSeal,
      storage,
      createdAt,
    };
  } catch {
    return null;
  }
}

export function clearLegacyAuthStorage(
  localStorageRef?: StorageLike | null,
  sessionStorageRef?: StorageLike | null,
  keys?: AuthStorageKeys,
): void {
  const resolved = resolveStorageKeys(keys);
  const localRef = localStorageRef ?? getSafeStorage('localStorage');
  const sessionRef = sessionStorageRef ?? getSafeStorage('sessionStorage');

  for (const legacyKey of resolved.legacyLocalKeys) {
    try {
      localRef?.removeItem(legacyKey);
    } catch {
      // Ignorar errores de almacenamiento restringido.
    }
  }

  for (const legacyKey of resolved.legacySessionKeys) {
    try {
      sessionRef?.removeItem(legacyKey);
    } catch {
      // Ignorar errores de almacenamiento restringido.
    }
  }
}

export function clearAuthSession(
  localStorageRef?: StorageLike | null,
  sessionStorageRef?: StorageLike | null,
  keys?: AuthStorageKeys,
): void {
  const resolved = resolveStorageKeys(keys);
  const localRef = localStorageRef ?? getSafeStorage('localStorage');
  const sessionRef = sessionStorageRef ?? getSafeStorage('sessionStorage');

  clearLegacyAuthStorage(localRef, sessionRef, keys);

  try {
    localRef?.removeItem(resolved.localKey);
  } catch {
    // Ignorar errores de almacenamiento restringido.
  }

  try {
    sessionRef?.removeItem(resolved.sessionKey);
  } catch {
    // Ignorar errores de almacenamiento restringido.
  }
}

export function saveAuthSession(
  session: StoredAuthSession,
  localStorageRef?: StorageLike | null,
  sessionStorageRef?: StorageLike | null,
  keys?: AuthStorageKeys,
): void {
  const resolved = resolveStorageKeys(keys);
  const localRef = localStorageRef ?? getSafeStorage('localStorage');
  const sessionRef = sessionStorageRef ?? getSafeStorage('sessionStorage');

  clearLegacyAuthStorage(localRef, sessionRef, keys);
  const serialized = serializeAuthSession(session);

  try {
    if (session.storage === 'local') {
      localRef?.setItem(resolved.localKey, serialized);
      sessionRef?.removeItem(resolved.sessionKey);
    } else {
      sessionRef?.setItem(resolved.sessionKey, serialized);
      localRef?.removeItem(resolved.localKey);
    }
  } catch {
    // Ignorar errores de almacenamiento restringido.
  }
}

export function readAuthSession(
  localStorageRef?: StorageLike | null,
  sessionStorageRef?: StorageLike | null,
  keys?: AuthStorageKeys,
): StoredAuthSession | null {
  const resolved = resolveStorageKeys(keys);
  const localRef = localStorageRef ?? getSafeStorage('localStorage');
  const sessionRef = sessionStorageRef ?? getSafeStorage('sessionStorage');

  clearLegacyAuthStorage(localRef, sessionRef, keys);

  try {
    const localSession = parseAuthSession(
      localRef?.getItem(resolved.localKey) ?? null,
      'local',
    );
    if (localSession) {
      return localSession;
    }
  } catch {
    // Ignorar errores de almacenamiento restringido.
  }

  try {
    const sessionSession = parseAuthSession(
      sessionRef?.getItem(resolved.sessionKey) ?? null,
      'session',
    );
    if (sessionSession) {
      return sessionSession;
    }
  } catch {
    // Ignorar errores de almacenamiento restringido.
  }

  return null;
}

export function validateAuthSession<T extends AuthSessionUser>(
  session: StoredAuthSession | null,
  users: readonly T[],
  fallbackPin = '',
): AuthSessionValidationResult<T> {
  if (!session) {
    return { valid: false, user: null, reason: 'none' };
  }

  if (users.length === 0) {
    return { valid: true, user: null, reason: 'loading' };
  }

  const user = users.find((candidate) => candidate.ID_USUARIO.trim() === session.userId);
  if (!user || !user.ACTIVO) {
    return { valid: false, user: null, reason: 'inactive' };
  }

  const expectedSeal = computeCredentialSeal(user, fallbackPin);
  if (expectedSeal !== session.credentialSeal) {
    return { valid: false, user: null, reason: 'pin_changed' };
  }

  return { valid: true, user, reason: 'ok' };
}

export function validatePinChange(
  currentUser: Pick<AuthSessionUser, 'PIN_ACCESO'>,
  currentPin: string,
  newPin: string,
  confirmPin: string,
  fallbackPin = '',
): PinChangeValidationResult {
  const cleanCurrent = String(currentPin ?? '').trim();
  const expectedCurrent = (currentUser.PIN_ACCESO ?? '').trim() || fallbackPin.trim();

  if (!cleanCurrent || !expectedCurrent || cleanCurrent !== expectedCurrent) {
    return {
      ok: false,
      message: 'El PIN actual no coincide.',
    };
  }

  const cleanNew = String(newPin ?? '').trim();
  if (!PIN_REGEX.test(cleanNew)) {
    return {
      ok: false,
      message: 'El nuevo PIN debe tener entre 4 y 6 dígitos numéricos.',
    };
  }

  const cleanConfirm = String(confirmPin ?? '').trim();
  if (cleanNew !== cleanConfirm) {
    return {
      ok: false,
      message: 'La confirmación del nuevo PIN no coincide.',
    };
  }

  if (cleanNew === cleanCurrent) {
    return {
      ok: false,
      message: 'El nuevo PIN debe ser diferente al PIN actual.',
    };
  }

  return { ok: true, newPin: cleanNew };
}
