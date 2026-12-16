import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  useCecasaTheme,
  type ThemeMode,
} from '../hooks/useCecasaTheme';
import type { DataRepository } from '../repositories/DataRepository';
import {
  createDataRepository,
  SheetsRepository,
} from '../repositories/SheetsRepository';
import {
  getRolePermissions,
  type RolePermissions,
} from '../constants/catalogs';
import type {
  AttachmentCategory,
  Bidon,
  Chofer,
  MaquinariaDataset,
  RegistroBidon,
  RegistroCombustible,
  RegistroGasto,
  RegistroMantenimiento,
  Seguro,
  TimeHorizon,
  TipoUnidad,
  ToastMessage,
  ToastType,
  Unidad,
  UploadAttachmentResult,
  UsuarioSistema,
} from '../types';
import { getPeriodRange, type PeriodRange } from '../utils/calculations';
import {
  clearAuthSession,
  createAuthSession,
  readAuthSession,
  saveAuthSession,
  validateAuthSession,
} from './authSession';

export const REFERENCE_CUTOFF_DATE = new Date(2026, 11, 16); // 16 Dic 2026

export interface LoginResult {
  ok: boolean;
  error?: string;
}

export interface AppContextValue {
  // Datos y sincronización
  data: MaquinariaDataset;
  loading: boolean;
  isSyncing: boolean;
  isSheetsMode: boolean;
  sheetsReadOnly: boolean;
  reloadData: () => Promise<void>;
  syncNow: () => Promise<void>;
  resetDemoData: () => Promise<void>;

  // Filtros globales
  horizon: TimeHorizon;
  setHorizon: (horizon: TimeHorizon) => void;
  periodRange: PeriodRange;
  selectedTiposUnidad: TipoUnidad[];
  setSelectedTiposUnidad: (tipos: TipoUnidad[]) => void;
  globalSearch: string;
  setGlobalSearch: (query: string) => void;
  filteredUnidades: Unidad[];

  // Tema
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;

  // Autenticación e impersonación
  authenticatedUser: UsuarioSistema | null;
  impersonatedUser: UsuarioSistema | null;
  impersonatedUserId: string | null;
  effectiveUser: UsuarioSistema | null;
  setImpersonatedUserId: (userId: string | null) => void;
  isRestoringSession: boolean;
  permissions: RolePermissions;
  readOnly: boolean;
  canAccessAdmin: boolean;
  canManageUsers: boolean;
  login: (identifier: string, pin: string, rememberDevice: boolean) => Promise<LoginResult>;
  demoLogin: () => void;
  logout: () => void;
  changePin: (newPin: string) => Promise<{ ok: boolean; error?: string }>;
  uploadAttachment: (file: File, category: AttachmentCategory) => Promise<UploadAttachmentResult>;

  // Acciones rápidas / Toasts
  quickActionOpen: boolean;
  setQuickActionOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  pushToast: (type: ToastType, title: string, description?: string) => void;
  dismissToast: (id: string) => void;

  // Mutaciones CRUD desacopladas
  createUnidad: (unidad: Omit<Unidad, 'ID_Unidad'> & { ID_Unidad?: string }) => Promise<Unidad>;
  updateUnidad: (unidad: Unidad) => Promise<Unidad>;
  deleteUnidad: (idUnidad: string) => Promise<void>;

  createChofer: (chofer: Omit<Chofer, 'ID_Chofer'> & { ID_Chofer?: string }) => Promise<Chofer>;
  updateChofer: (chofer: Chofer) => Promise<Chofer>;
  deleteChofer: (idChofer: string) => Promise<void>;

  createBidon: (bidon: Omit<Bidon, 'ID_Bidon'> & { ID_Bidon?: string }) => Promise<Bidon>;
  updateBidon: (bidon: Bidon) => Promise<Bidon>;
  deleteBidon: (idBidon: string) => Promise<void>;

  createSeguro: (seguro: Omit<Seguro, 'ID_Seguro'> & { ID_Seguro?: string }) => Promise<Seguro>;
  updateSeguro: (seguro: Seguro) => Promise<Seguro>;
  deleteSeguro: (idSeguro: string) => Promise<void>;

  createRegistroCombustible: (
    registro: Omit<RegistroCombustible, 'ID_Registro'> & { ID_Registro?: string },
  ) => Promise<RegistroCombustible>;
  updateRegistroCombustible: (registro: RegistroCombustible) => Promise<RegistroCombustible>;
  deleteRegistroCombustible: (idRegistro: string) => Promise<void>;

  createRegistroBidon: (
    registro: Omit<RegistroBidon, 'ID_Registro'> & { ID_Registro?: string },
  ) => Promise<RegistroBidon>;
  updateRegistroBidon: (registro: RegistroBidon) => Promise<RegistroBidon>;
  deleteRegistroBidon: (idRegistro: string) => Promise<void>;

  createRegistroGasto: (
    registro: Omit<RegistroGasto, 'ID_Registro'> & { ID_Registro?: string },
  ) => Promise<RegistroGasto>;
  updateRegistroGasto: (registro: RegistroGasto) => Promise<RegistroGasto>;
  deleteRegistroGasto: (idRegistro: string) => Promise<void>;

  createRegistroMantenimiento: (
    registro: Omit<RegistroMantenimiento, 'ID_Registro'> & { ID_Registro?: string },
  ) => Promise<RegistroMantenimiento>;
  updateRegistroMantenimiento: (registro: RegistroMantenimiento) => Promise<RegistroMantenimiento>;
  deleteRegistroMantenimiento: (idRegistro: string) => Promise<void>;

  createUsuario: (
    usuario: Omit<UsuarioSistema, 'ID_USUARIO'> & { ID_USUARIO?: string },
  ) => Promise<UsuarioSistema>;
  updateUsuario: (usuario: UsuarioSistema) => Promise<UsuarioSistema>;
  deleteUsuario: (userId: string) => Promise<void>;
}

const EMPTY_DATASET: MaquinariaDataset = {
  unidades: [],
  choferes: [],
  bidones: [],
  seguros: [],
  registrosCombustible: [],
  registrosBidones: [],
  registrosGastos: [],
  registrosMantenimiento: [],
  usuarios: [],
};

const AppContext = createContext<AppContextValue | null>(null);

export interface AppProviderProps {
  children: ReactNode;
  repository?: DataRepository;
}

export function AppProvider({
  children,
  repository,
}: AppProviderProps): React.JSX.Element {
  const runtimeRepo = useMemo(() => {
    if (repository) {
      const sheetsRepo = repository instanceof SheetsRepository ? repository : null;
      return {
        repository,
        isSheetsMode: sheetsRepo !== null,
        sheetsReadOnly: sheetsRepo ? sheetsRepo.isReadOnly() : false,
      };
    }
    return createDataRepository();
  }, [repository]);

  const repo = runtimeRepo.repository;
  const isSheetsMode = runtimeRepo.isSheetsMode;
  const sheetsReadOnly = runtimeRepo.sheetsReadOnly;

  const { theme, isDark, toggleTheme } = useCecasaTheme();

  const [data, setData] = useState<MaquinariaDataset>(EMPTY_DATASET);
  const dataRef = useRef<MaquinariaDataset>(EMPTY_DATASET);
  const updateDataset = useCallback((next: MaquinariaDataset) => {
    dataRef.current = next;
    setData(next);
  }, []);

  const [loading, setLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(true);

  const [horizon, setHorizon] = useState<TimeHorizon>('3M');
  const [selectedTiposUnidad, setSelectedTiposUnidad] = useState<TipoUnidad[]>([]);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [quickActionOpen, setQuickActionOpen] = useState<boolean>(false);

  const [authenticatedUserId, setAuthenticatedUserId] = useState<string | null>(null);
  const [impersonatedUserId, setImpersonatedUserId] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastType, title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, 4200);
      }
    },
    [],
  );

  const syncSessionWithUsers = useCallback((usuarios: UsuarioSistema[]) => {
    const storedSession = readAuthSession();
    const validation = validateAuthSession(storedSession, usuarios);
    if (validation.valid && validation.user) {
      setAuthenticatedUserId(validation.user.ID_USUARIO);
    } else {
      clearAuthSession();
      setAuthenticatedUserId(null);
    }
  }, []);

  const syncNow = useCallback(async () => {
    setIsSyncing(true);
    try {
      const loaded = await repo.getAllData();
      updateDataset(loaded);
      syncSessionWithUsers(loaded.usuarios);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error de sincronización.';
      pushToast('error', 'No se pudo sincronizar con Google Sheets', message);
    } finally {
      setIsSyncing(false);
    }
  }, [repo, updateDataset, syncSessionWithUsers, pushToast]);

  const reloadData = useCallback(async () => {
    setLoading(true);
    setIsSyncing(true);
    try {
      const loaded = await repo.getAllData();
      updateDataset(loaded);
      syncSessionWithUsers(loaded.usuarios);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo cargar la información.';
      pushToast('error', 'Error al recargar datos', message);
    } finally {
      setLoading(false);
      setIsSyncing(false);
    }
  }, [repo, updateDataset, syncSessionWithUsers, pushToast]);

  useEffect(() => {
    let active = true;

    const init = async (): Promise<void> => {
      const cached =
        repo instanceof SheetsRepository ? repo.getCachedData() : null;

      if (cached) {
        updateDataset(cached);
        syncSessionWithUsers(cached.usuarios);
        setLoading(false);
        setIsRestoringSession(false);
      }

      setIsSyncing(true);
      try {
        const loaded = await repo.getAllData();
        if (!active) {
          return;
        }
        updateDataset(loaded);
        syncSessionWithUsers(loaded.usuarios);
      } catch (err: unknown) {
        if (!active) {
          return;
        }
        const message = err instanceof Error ? err.message : 'Error al conectar con la base de datos.';
        if (cached) {
          pushToast(
            'warning',
            'Mostrando caché local reciente',
            `No se pudo sincronizar en segundo plano: ${message}`,
          );
        } else {
          pushToast('error', 'Error de conexión con Google Sheets', message);
        }
      } finally {
        if (active) {
          setLoading(false);
          setIsSyncing(false);
          setIsRestoringSession(false);
        }
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, [repo, updateDataset, syncSessionWithUsers, pushToast]);

  const authenticatedUser = useMemo(
    () => data.usuarios.find((u) => u.ID_USUARIO === authenticatedUserId) ?? null,
    [data.usuarios, authenticatedUserId],
  );

  const impersonatedUser = useMemo(() => {
    if (!impersonatedUserId || !authenticatedUser) {
      return null;
    }
    const found = data.usuarios.find(
      (u) => u.ID_USUARIO === impersonatedUserId && u.ACTIVO,
    );
    return found ?? null;
  }, [data.usuarios, impersonatedUserId, authenticatedUser]);

  const effectiveUser = impersonatedUser ?? authenticatedUser;
  const permissions = useMemo(
    () => getRolePermissions(effectiveUser?.ROL),
    [effectiveUser?.ROL],
  );
  const readOnly = sheetsReadOnly || !permissions.canWrite;
  const canAccessAdmin = permissions.canAccessAdmin;
  const canManageUsers = permissions.canManageUsers;

  const periodRange = useMemo(
    () => getPeriodRange(horizon, REFERENCE_CUTOFF_DATE),
    [horizon],
  );

  const filteredUnidades = useMemo(() => {
    const query = globalSearch.trim().toLowerCase();
    return data.unidades.filter((u) => {
      if (
        selectedTiposUnidad.length > 0 &&
        !selectedTiposUnidad.includes(u.Tipo_Unidad)
      ) {
        return false;
      }
      if (!query) {
        return true;
      }
      const chofer = data.choferes.find((c) => c.ID_Chofer === u.ID_Chofer);
      return (
        u.Codigo.toLowerCase().includes(query) ||
        u.Modelo.toLowerCase().includes(query) ||
        u.Descripcion.toLowerCase().includes(query) ||
        u.Placas.toLowerCase().includes(query) ||
        u.Area.toLowerCase().includes(query) ||
        (chofer ? chofer.Nombre_Completo.toLowerCase().includes(query) : false)
      );
    });
  }, [data.unidades, data.choferes, selectedTiposUnidad, globalSearch]);

  const login = useCallback(
    async (
      identifier: string,
      pin: string,
      rememberDevice: boolean,
    ): Promise<LoginResult> => {
      const cleanIdentifier = identifier.trim().toLowerCase();
      const cleanPin = pin.trim();

      const candidate = data.usuarios.find(
        (u) =>
          u.ID_USUARIO.toLowerCase() === cleanIdentifier ||
          u.EMAIL.toLowerCase() === cleanIdentifier,
      );

      if (!candidate) {
        return { ok: false, error: 'Usuario no encontrado en el directorio.' };
      }
      if (!candidate.ACTIVO) {
        return { ok: false, error: 'La cuenta se encuentra inactiva.' };
      }
      if (candidate.PIN_ACCESO.trim() !== cleanPin) {
        return { ok: false, error: 'PIN de acceso incorrecto.' };
      }

      const session = createAuthSession(candidate, rememberDevice);
      saveAuthSession(session);
      setAuthenticatedUserId(candidate.ID_USUARIO);
      setImpersonatedUserId(null);
      pushToast('success', 'Sesión iniciada', `Bienvenido, ${candidate.NOMBRE_COMPLETO}`);
      return { ok: true };
    },
    [data.usuarios, pushToast],
  );

  const demoLogin = useCallback(() => {
    const demoUser =
      data.usuarios.find(
        (u) => u.ACTIVO && u.EMAIL.toLowerCase() === 'frivera@equipocecasa.com',
      ) ?? data.usuarios.find((u) => u.ACTIVO);

    if (!demoUser) {
      pushToast('error', 'Sin usuarios activos', 'No hay usuarios disponibles en el catálogo.');
      return;
    }

    const session = createAuthSession(demoUser, true);
    saveAuthSession(session);
    setAuthenticatedUserId(demoUser.ID_USUARIO);
    setImpersonatedUserId(null);
    pushToast('info', 'Acceso local activo', `Sesión: ${demoUser.NOMBRE_COMPLETO}`);
  }, [data.usuarios, pushToast]);

  const logout = useCallback(() => {
    clearAuthSession();
    setAuthenticatedUserId(null);
    setImpersonatedUserId(null);
  }, []);

  const changePin = useCallback(
    async (newPin: string): Promise<{ ok: boolean; error?: string }> => {
      if (!authenticatedUser) {
        return { ok: false, error: 'No hay una sesión activa.' };
      }
      if (sheetsReadOnly) {
        return {
          ok: false,
          error: 'Google Sheets — Solo lectura: no es posible modificar el PIN en este modo.',
        };
      }
      try {
        const updated = await repo.updateUserPin(authenticatedUser.ID_USUARIO, newPin);
        const refreshed = await repo.getAllData();
        updateDataset(refreshed);
        const currentSession = readAuthSession();
        const remember = currentSession?.storage !== 'session';
        saveAuthSession(createAuthSession(updated, remember));
        pushToast('success', 'PIN actualizado', 'Tu nuevo PIN quedó guardado.');
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'No se pudo cambiar el PIN.',
        };
      }
    },
    [authenticatedUser, sheetsReadOnly, repo, updateDataset, pushToast],
  );

  const resetDemoData = useCallback(async () => {
    try {
      const seeded = await repo.resetToSeed();
      updateDataset(seeded);
      pushToast('info', 'Datos restaurados', 'Se restableció la base local inicial de CECASA.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Operación no permitida.';
      pushToast('error', 'No se pudo restablecer', message);
    }
  }, [repo, updateDataset, pushToast]);

  const ensureWritable = useCallback((): void => {
    if (sheetsReadOnly) {
      throw new Error(
        'Google Sheets — Solo lectura: las modificaciones están deshabilitadas por seguridad.',
      );
    }
    if (!permissions.canWrite) {
      throw new Error(
        `Tu rol (${permissions.role}) es de solo consulta y no permite modificar registros.`,
      );
    }
  }, [sheetsReadOnly, permissions.canWrite, permissions.role]);

  const ensureCanManageUsers = useCallback((): void => {
    ensureWritable();
    if (!permissions.canManageUsers) {
      throw new Error('Solo Dirección de Proyectos puede administrar usuarios y roles.');
    }
  }, [ensureWritable, permissions.canManageUsers]);

  const uploadAttachment = useCallback(
    async (file: File, category: AttachmentCategory): Promise<UploadAttachmentResult> => {
      ensureWritable();
      return repo.uploadAttachment(file, category);
    },
    [ensureWritable, repo],
  );

  const applyOptimisticMutation = useCallback(
    async <T,>(
      optimisticUpdater: (prev: MaquinariaDataset) => MaquinariaDataset,
      action: () => Promise<T>,
      successTitle?: string,
    ): Promise<T> => {
      ensureWritable();
      const previous = dataRef.current;
      updateDataset(optimisticUpdater(previous));

      try {
        const result = await action();
        const refreshed = await repo.getAllData();
        updateDataset(refreshed);
        if (successTitle) {
          pushToast('success', successTitle);
        }
        return result;
      } catch (err: unknown) {
        updateDataset(previous);
        const message = err instanceof Error ? err.message : 'Operación no completada.';
        pushToast('error', 'No se pudo guardar en la base de datos', message);
        throw err;
      }
    },
    [ensureWritable, repo, updateDataset, pushToast],
  );

  const value: AppContextValue = {
    data,
    loading,
    isSyncing,
    isSheetsMode,
    sheetsReadOnly,
    reloadData,
    syncNow,
    resetDemoData,
    horizon,
    setHorizon,
    periodRange,
    selectedTiposUnidad,
    setSelectedTiposUnidad,
    globalSearch,
    setGlobalSearch,
    filteredUnidades,
    theme,
    isDark,
    toggleTheme,
    authenticatedUser,
    impersonatedUser,
    impersonatedUserId,
    effectiveUser,
    setImpersonatedUserId,
    isRestoringSession,
    permissions,
    readOnly,
    canAccessAdmin,
    canManageUsers,
    login,
    demoLogin,
    logout,
    changePin,
    uploadAttachment,
    quickActionOpen,
    setQuickActionOpen,
    toasts,
    pushToast,
    dismissToast,
    createUnidad: (u) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          unidades: [...prev.unidades, { ...u, ID_Unidad: u.ID_Unidad ?? 'temp' }],
        }),
        () => repo.createUnidad(u),
        'Unidad registrada',
      ),
    updateUnidad: (u) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          unidades: prev.unidades.map((item) => (item.ID_Unidad === u.ID_Unidad ? u : item)),
        }),
        () => repo.updateUnidad(u),
        'Unidad actualizada',
      ),
    deleteUnidad: (id) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          unidades: prev.unidades.filter((item) => item.ID_Unidad !== id),
        }),
        () => repo.deleteUnidad(id),
        'Unidad eliminada',
      ),
    createChofer: (c) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          choferes: [...prev.choferes, { ...c, ID_Chofer: c.ID_Chofer ?? 'temp' }],
        }),
        () => repo.createChofer(c),
        'Chofer registrado',
      ),
    updateChofer: (c) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          choferes: prev.choferes.map((item) => (item.ID_Chofer === c.ID_Chofer ? c : item)),
        }),
        () => repo.updateChofer(c),
        'Chofer actualizado',
      ),
    deleteChofer: (id) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          choferes: prev.choferes.filter((item) => item.ID_Chofer !== id),
        }),
        () => repo.deleteChofer(id),
        'Chofer eliminado',
      ),
    createBidon: (b) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          bidones: [...prev.bidones, { ...b, ID_Bidon: b.ID_Bidon ?? 'temp' }],
        }),
        () => repo.createBidon(b),
        'Bidón registrado',
      ),
    updateBidon: (b) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          bidones: prev.bidones.map((item) => (item.ID_Bidon === b.ID_Bidon ? b : item)),
        }),
        () => repo.updateBidon(b),
        'Bidón actualizado',
      ),
    deleteBidon: (id) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          bidones: prev.bidones.filter((item) => item.ID_Bidon !== id),
        }),
        () => repo.deleteBidon(id),
        'Bidón eliminado',
      ),
    createSeguro: (s) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          seguros: [...prev.seguros, { ...s, ID_Seguro: s.ID_Seguro ?? 'temp' }],
        }),
        () => repo.createSeguro(s),
        'Póliza registrada',
      ),
    updateSeguro: (s) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          seguros: prev.seguros.map((item) => (item.ID_Seguro === s.ID_Seguro ? s : item)),
        }),
        () => repo.updateSeguro(s),
        'Póliza actualizada',
      ),
    deleteSeguro: (id) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          seguros: prev.seguros.filter((item) => item.ID_Seguro !== id),
        }),
        () => repo.deleteSeguro(id),
        'Póliza eliminada',
      ),
    createRegistroCombustible: (r) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosCombustible: [
            ...prev.registrosCombustible,
            { ...r, ID_Registro: r.ID_Registro ?? 'temp' },
          ],
        }),
        () => repo.createRegistroCombustible(r),
        'Carga de combustible registrada',
      ),
    updateRegistroCombustible: (r) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosCombustible: prev.registrosCombustible.map((item) =>
            item.ID_Registro === r.ID_Registro ? r : item,
          ),
        }),
        () => repo.updateRegistroCombustible(r),
        'Carga actualizada',
      ),
    deleteRegistroCombustible: (id) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosCombustible: prev.registrosCombustible.filter(
            (item) => item.ID_Registro !== id,
          ),
        }),
        () => repo.deleteRegistroCombustible(id),
        'Carga eliminada',
      ),
    createRegistroBidon: (r) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosBidones: [
            ...prev.registrosBidones,
            { ...r, ID_Registro: r.ID_Registro ?? 'temp' },
          ],
        }),
        () => repo.createRegistroBidon(r),
        'Carga de bidón registrada',
      ),
    updateRegistroBidon: (r) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosBidones: prev.registrosBidones.map((item) =>
            item.ID_Registro === r.ID_Registro ? r : item,
          ),
        }),
        () => repo.updateRegistroBidon(r),
        'Registro de bidón actualizado',
      ),
    deleteRegistroBidon: (id) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosBidones: prev.registrosBidones.filter((item) => item.ID_Registro !== id),
        }),
        () => repo.deleteRegistroBidon(id),
        'Registro de bidón eliminado',
      ),
    createRegistroGasto: (r) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosGastos: [
            ...prev.registrosGastos,
            { ...r, ID_Registro: r.ID_Registro ?? 'temp' },
          ],
        }),
        () => repo.createRegistroGasto(r),
        'Gasto registrado',
      ),
    updateRegistroGasto: (r) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosGastos: prev.registrosGastos.map((item) =>
            item.ID_Registro === r.ID_Registro ? r : item,
          ),
        }),
        () => repo.updateRegistroGasto(r),
        'Gasto actualizado',
      ),
    deleteRegistroGasto: (id) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosGastos: prev.registrosGastos.filter((item) => item.ID_Registro !== id),
        }),
        () => repo.deleteRegistroGasto(id),
        'Gasto eliminado',
      ),
    createRegistroMantenimiento: (r) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosMantenimiento: [
            ...prev.registrosMantenimiento,
            { ...r, ID_Registro: r.ID_Registro ?? 'temp' },
          ],
        }),
        () => repo.createRegistroMantenimiento(r),
        'Mantenimiento registrado',
      ),
    updateRegistroMantenimiento: (r) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosMantenimiento: prev.registrosMantenimiento.map((item) =>
            item.ID_Registro === r.ID_Registro ? r : item,
          ),
        }),
        () => repo.updateRegistroMantenimiento(r),
        'Mantenimiento actualizado',
      ),
    deleteRegistroMantenimiento: (id) =>
      applyOptimisticMutation(
        (prev) => ({
          ...prev,
          registrosMantenimiento: prev.registrosMantenimiento.filter(
            (item) => item.ID_Registro !== id,
          ),
        }),
        () => repo.deleteRegistroMantenimiento(id),
        'Mantenimiento eliminado',
      ),
    createUsuario: (u) => {
      ensureCanManageUsers();
      return applyOptimisticMutation(
        (prev) => ({
          ...prev,
          usuarios: [...prev.usuarios, { ...u, ID_USUARIO: u.ID_USUARIO ?? 'temp' }],
        }),
        () => repo.createUsuario(u),
        'Usuario registrado',
      );
    },
    updateUsuario: (u) => {
      ensureCanManageUsers();
      return applyOptimisticMutation(
        (prev) => ({
          ...prev,
          usuarios: prev.usuarios.map((item) =>
            item.ID_USUARIO === u.ID_USUARIO ? u : item,
          ),
        }),
        () => repo.updateUsuario(u),
        'Usuario actualizado',
      );
    },
    deleteUsuario: (id) => {
      ensureCanManageUsers();
      return applyOptimisticMutation(
        (prev) => ({
          ...prev,
          usuarios: prev.usuarios.filter((item) => item.ID_USUARIO !== id),
        }),
        () => repo.deleteUsuario(id),
        'Usuario eliminado',
      );
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext debe utilizarse dentro de <AppProvider>.');
  }
  return ctx;
}
