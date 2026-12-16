import { normalizeRolSistema } from '../constants/catalogs';
import type {
  AreaCatalogo,
  AttachmentCategory,
  Bidon,
  Chofer,
  MaquinariaDataset,
  RazonSocial,
  RegistroBidon,
  RegistroCombustible,
  RegistroGasto,
  RegistroMantenimiento,
  Seguro,
  TipoBidon,
  TipoCombustible,
  TipoGasto,
  TipoLicencia,
  TipoMantenimiento,
  TipoSangre,
  TipoSeguro,
  TipoUnidad,
  TipoVigencia,
  Unidad,
  UploadAttachmentResult,
  UsuarioSistema,
} from '../types';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  encodeFileToBase64,
  MAX_ATTACHMENT_BYTES,
  validateAttachmentFile,
  type DataRepository,
} from './DataRepository';
import { LocalStorageRepository } from './LocalStorageRepository';

export const SHEETS_CACHE_KEY = 'maquinaria_cecasa_sheets_cache_v1';
export {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  encodeFileToBase64,
  MAX_ATTACHMENT_BYTES,
  validateAttachmentFile,
};

export type ProductiveSheetName =
  | 'Unidades'
  | 'Choferes'
  | 'Bidones'
  | 'Seguros'
  | 'Registros_Combustible'
  | 'Registros_Bidones'
  | 'Registros_Gastos'
  | 'Registros_Mantenimiento'
  | 'CAT_USUARIOS';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export interface SheetsRepositoryConfig {
  baseUrl: string;
  apiToken: string;
  readOnly: boolean;
  cacheKey?: string;
  storage?: StorageAdapter | null;
  fetchImpl?: FetchLike;
}

export interface RepositoryEnv {
  VITE_APPS_SCRIPT_URL?: string;
  VITE_API_TOKEN?: string;
  VITE_SHEETS_READ_ONLY?: string;
}

export interface RepositoryRuntimeInfo {
  repository: DataRepository;
  isSheetsMode: boolean;
  sheetsReadOnly: boolean;
}

interface AppsScriptGetAllResponse {
  ok?: boolean;
  error?: string;
  data?: unknown;
}

interface AppsScriptMutationResponse {
  ok?: boolean;
  error?: string;
  record?: unknown;
  found?: boolean;
  deletedCount?: number;
}

interface AppsScriptUploadResponse {
  ok?: boolean;
  error?: string;
  fileUrl?: string;
  fileId?: string;
  fileName?: string;
}

function getBrowserStorage(): StorageAdapter | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((item) => asRecord(item));
}

function strVal(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) {
    return fallback;
  }
  return String(value).trim();
}

function numVal(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  const cleaned = String(value ?? '').replace(/[$,\s]/g, '');
  if (!cleaned) {
    return fallback;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function boolVal(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  const normalized = String(value ?? '').trim().toLowerCase();
  if (
    normalized === 'true' ||
    normalized === 'sí' ||
    normalized === 'si' ||
    normalized === '1' ||
    normalized === 'activo' ||
    normalized === 'yes'
  ) {
    return true;
  }
  if (
    normalized === 'false' ||
    normalized === 'no' ||
    normalized === '0' ||
    normalized === '' ||
    normalized === 'inactivo'
  ) {
    return false;
  }
  return fallback;
}

function normalizeUnidad(raw: Record<string, unknown>): Unidad {
  return {
    ID_Unidad: strVal(raw.ID_Unidad),
    Codigo: strVal(raw.Codigo),
    Modelo: strVal(raw.Modelo),
    Fecha: strVal(raw.Fecha),
    Valor_Adquisicion: numVal(raw.Valor_Adquisicion),
    Razon_Social: (strVal(raw.Razon_Social, 'CEC') as RazonSocial),
    Descripcion: strVal(raw.Descripcion),
    Placas: strVal(raw.Placas),
    No_Serie: strVal(raw.No_Serie),
    Area: (strVal(raw.Area, 'Maquinaria') as AreaCatalogo),
    Tipo_Unidad: (strVal(raw.Tipo_Unidad, 'Ligera') as TipoUnidad),
    ID_Chofer: strVal(raw.ID_Chofer),
    Tipo_Combustible: (strVal(raw.Tipo_Combustible, 'Diésel') as TipoCombustible),
    Km_Inicial: numVal(raw.Km_Inicial),
    Km_Actual: numVal(raw.Km_Actual),
    Valor_Mercado: numVal(raw.Valor_Mercado),
    Activo: boolVal(raw.Activo, true),
    Presupuesto: numVal(raw.Presupuesto),
    Factura: strVal(raw.Factura),
  };
}

function normalizeChofer(raw: Record<string, unknown>): Chofer {
  return {
    ID_Chofer: strVal(raw.ID_Chofer),
    Nombre_Completo: strVal(raw.Nombre_Completo),
    Fecha_Nacimiento: strVal(raw.Fecha_Nacimiento),
    Domicilio: strVal(raw.Domicilio),
    Fecha_Licencia: strVal(raw.Fecha_Licencia),
    Tipo_Licencia: (strVal(raw.Tipo_Licencia, 'Tipo A') as TipoLicencia),
    Tipo_Sangre: (strVal(raw.Tipo_Sangre, 'O+') as TipoSangre),
    Telefono: strVal(raw.Telefono),
    Area: (strVal(raw.Area, 'Operaciones') as AreaCatalogo),
    Licencia: strVal(raw.Licencia),
  };
}

function normalizeBidon(raw: Record<string, unknown>): Bidon {
  return {
    ID_Bidon: strVal(raw.ID_Bidon),
    Codigo: strVal(raw.Codigo),
    Nombre: strVal(raw.Nombre),
    Tipo_Bidon: (strVal(raw.Tipo_Bidon, 'Diésel') as TipoBidon),
    ID_Encargado: strVal(raw.ID_Encargado),
  };
}

function normalizeSeguro(raw: Record<string, unknown>): Seguro {
  return {
    ID_Seguro: strVal(raw.ID_Seguro),
    ID_Unidad: strVal(raw.ID_Unidad),
    Aseguradora: strVal(raw.Aseguradora),
    Tipo_Seguro: (strVal(raw.Tipo_Seguro, 'Amplia') as TipoSeguro),
    Poliza: strVal(raw.Poliza),
    Fecha_Pago: strVal(raw.Fecha_Pago),
    Tipo_Vigencia: (strVal(raw.Tipo_Vigencia, 'Anual') as TipoVigencia),
    Vigencia: strVal(raw.Vigencia),
    Compañia: strVal(raw['Compañia'] ?? raw.Compania),
    Encargado: strVal(raw.Encargado),
    Telefono: strVal(raw.Telefono),
    Costo: numVal(raw.Costo),
    Telefono_Emergencia: strVal(raw.Telefono_Emergencia),
    Tipo_Cobertura: strVal(raw.Tipo_Cobertura),
    Poliza_Archivo: strVal(raw.Poliza_Archivo),
  };
}

function normalizeRegistroCombustible(raw: Record<string, unknown>): RegistroCombustible {
  return {
    ID_Registro: strVal(raw.ID_Registro),
    Fecha: strVal(raw.Fecha),
    Folio_Nota: strVal(raw.Folio_Nota),
    ID_Unidad: strVal(raw.ID_Unidad),
    ID_Chofer: strVal(raw.ID_Chofer),
    Litros: numVal(raw.Litros),
    Precio: numVal(raw.Precio),
    Km_Actual: numVal(raw.Km_Actual),
    Km_Anterior: numVal(raw.Km_Anterior),
  };
}

function normalizeRegistroBidon(raw: Record<string, unknown>): RegistroBidon {
  return {
    ID_Registro: strVal(raw.ID_Registro),
    Fecha: strVal(raw.Fecha),
    Folio_Nota: strVal(raw.Folio_Nota),
    ID_Bidon: strVal(raw.ID_Bidon),
    ID_Encargado: strVal(raw.ID_Encargado),
    Litros: numVal(raw.Litros),
    Precio: numVal(raw.Precio),
  };
}

function normalizeRegistroGasto(raw: Record<string, unknown>): RegistroGasto {
  return {
    ID_Registro: strVal(raw.ID_Registro),
    Fecha: strVal(raw.Fecha),
    ID_Unidad: strVal(raw.ID_Unidad),
    Proveedor: strVal(raw.Proveedor),
    Tipo: (strVal(raw.Tipo, 'Servicios') as TipoGasto),
    Documento: strVal(raw.Documento),
    Folio_Documento: strVal(raw.Folio_Documento),
    Descripcion: strVal(raw.Descripcion),
    Importe: numVal(raw.Importe),
  };
}

function normalizeRegistroMantenimiento(raw: Record<string, unknown>): RegistroMantenimiento {
  return {
    ID_Registro: strVal(raw.ID_Registro),
    Fecha: strVal(raw.Fecha),
    ID_Unidad: strVal(raw.ID_Unidad),
    Folio: strVal(raw.Folio),
    Km_Actual: numVal(raw.Km_Actual),
    Tipo_Mantenimiento: (strVal(raw.Tipo_Mantenimiento, 'Preventivo') as TipoMantenimiento),
    Descripcion: strVal(raw.Descripcion),
    Taller: strVal(raw.Taller),
    Factura: strVal(raw.Factura),
  };
}

function normalizeUsuario(raw: Record<string, unknown>): UsuarioSistema {
  return {
    ID_USUARIO: strVal(raw.ID_USUARIO),
    NOMBRE_COMPLETO: strVal(raw.NOMBRE_COMPLETO),
    EMAIL: strVal(raw.EMAIL),
    ROL: normalizeRolSistema(strVal(raw.ROL, 'Jefe Administrativo')),
    ACTIVO: boolVal(raw.ACTIVO, true),
    PIN_ACCESO: strVal(raw.PIN_ACCESO, '1234'),
    AREA: strVal(raw.AREA, 'Proyectos'),
    ES_JEFE_AREA: boolVal(raw.ES_JEFE_AREA, false),
  };
}

export function normalizeDataset(raw: unknown): MaquinariaDataset {
  const obj = asRecord(raw);
  return {
    unidades: asArray(obj.unidades).map(normalizeUnidad),
    choferes: asArray(obj.choferes).map(normalizeChofer),
    bidones: asArray(obj.bidones).map(normalizeBidon),
    seguros: asArray(obj.seguros).map(normalizeSeguro),
    registrosCombustible: asArray(obj.registrosCombustible).map(normalizeRegistroCombustible),
    registrosBidones: asArray(obj.registrosBidones).map(normalizeRegistroBidon),
    registrosGastos: asArray(obj.registrosGastos).map(normalizeRegistroGasto),
    registrosMantenimiento: asArray(obj.registrosMantenimiento).map(normalizeRegistroMantenimiento),
    usuarios: asArray(obj.usuarios).map(normalizeUsuario),
  };
}

function isDatasetPayloadValid(value: unknown): boolean {
  const obj = asRecord(value);
  return (
    Array.isArray(obj.unidades) &&
    Array.isArray(obj.choferes) &&
    Array.isArray(obj.bidones) &&
    Array.isArray(obj.seguros) &&
    Array.isArray(obj.registrosCombustible) &&
    Array.isArray(obj.registrosBidones) &&
    Array.isArray(obj.registrosGastos) &&
    Array.isArray(obj.registrosMantenimiento) &&
    Array.isArray(obj.usuarios)
  );
}

export class SheetsRepository implements DataRepository {
  private readonly baseUrl: string;
  private readonly apiToken: string;
  private readonly readOnly: boolean;
  private readonly cacheKey: string;
  private readonly storage: StorageAdapter | null;
  private readonly fetchImpl: FetchLike;

  constructor(config: SheetsRepositoryConfig) {
    this.baseUrl = config.baseUrl.trim();
    this.apiToken = config.apiToken.trim();
    this.readOnly = config.readOnly;
    this.cacheKey = config.cacheKey ?? SHEETS_CACHE_KEY;
    this.storage = config.storage !== undefined ? config.storage : getBrowserStorage();
    this.fetchImpl =
      config.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  isReadOnly(): boolean {
    return this.readOnly;
  }

  getCachedData(): MaquinariaDataset | null {
    if (!this.storage) {
      return null;
    }
    try {
      const raw = this.storage.getItem(this.cacheKey);
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!isDatasetPayloadValid(parsed)) {
        return null;
      }
      return normalizeDataset(parsed);
    } catch {
      return null;
    }
  }

  saveCachedData(dataset: MaquinariaDataset): void {
    if (!this.storage) {
      return;
    }
    try {
      this.storage.setItem(this.cacheKey, JSON.stringify(dataset));
    } catch {
      // Ignorar errores de cuota de almacenamiento local.
    }
  }

  private assertWritable(): void {
    if (this.readOnly) {
      throw new Error(
        'Google Sheets — Solo lectura: las modificaciones están deshabilitadas (VITE_SHEETS_READ_ONLY=true).',
      );
    }
  }

  private buildGetUrl(action: string): string {
    const separator = this.baseUrl.includes('?') ? '&' : '?';
    return `${this.baseUrl}${separator}action=${encodeURIComponent(action)}&token=${encodeURIComponent(this.apiToken)}`;
  }

  private async postAction(payload: {
    action: 'create' | 'update' | 'delete' | 'ensureUsersSheet';
    sheet?: ProductiveSheetName;
    record?: object;
    id?: string;
  }): Promise<AppsScriptMutationResponse> {
    this.assertWritable();

    const response = await this.fetchImpl(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        token: this.apiToken,
        ...payload,
      }),
    });

    if (!response.ok) {
      throw new Error(`Error HTTP ${response.status} al escribir en Google Sheets.`);
    }

    const parsed = (await response.json()) as AppsScriptMutationResponse;
    if (!parsed || parsed.ok !== true) {
      throw new Error(parsed?.error || 'Google Apps Script rechazó la operación.');
    }
    return parsed;
  }

  async getAllData(): Promise<MaquinariaDataset> {
    const response = await this.fetchImpl(this.buildGetUrl('getAll'), {
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error(`Error HTTP ${response.status} al sincronizar Google Sheets.`);
    }

    const parsed = (await response.json()) as AppsScriptGetAllResponse;
    if (!parsed || parsed.ok !== true || !parsed.data) {
      throw new Error(parsed?.error || 'Respuesta inválida de Google Apps Script.');
    }

    const normalized = normalizeDataset(parsed.data);
    this.saveCachedData(normalized);
    return normalized;
  }

  async resetToSeed(): Promise<MaquinariaDataset> {
    throw new Error(
      'No es posible restablecer datos semilla mientras la aplicación está conectada a Google Sheets.',
    );
  }

  // Unidades
  async createUnidad(
    unidad: Omit<Unidad, 'ID_Unidad'> & { ID_Unidad?: string },
  ): Promise<Unidad> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'Unidades',
      record: unidad,
    });
    return normalizeUnidad(asRecord(res.record));
  }

  async updateUnidad(unidad: Unidad): Promise<Unidad> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'Unidades',
      record: unidad,
    });
    return normalizeUnidad(asRecord(res.record));
  }

  async deleteUnidad(idUnidad: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'Unidades',
      id: idUnidad,
    });
  }

  // Choferes
  async createChofer(
    chofer: Omit<Chofer, 'ID_Chofer'> & { ID_Chofer?: string },
  ): Promise<Chofer> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'Choferes',
      record: chofer,
    });
    return normalizeChofer(asRecord(res.record));
  }

  async updateChofer(chofer: Chofer): Promise<Chofer> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'Choferes',
      record: chofer,
    });
    return normalizeChofer(asRecord(res.record));
  }

  async deleteChofer(idChofer: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'Choferes',
      id: idChofer,
    });
  }

  // Bidones
  async createBidon(
    bidon: Omit<Bidon, 'ID_Bidon'> & { ID_Bidon?: string },
  ): Promise<Bidon> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'Bidones',
      record: bidon,
    });
    return normalizeBidon(asRecord(res.record));
  }

  async updateBidon(bidon: Bidon): Promise<Bidon> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'Bidones',
      record: bidon,
    });
    return normalizeBidon(asRecord(res.record));
  }

  async deleteBidon(idBidon: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'Bidones',
      id: idBidon,
    });
  }

  // Seguros
  async createSeguro(
    seguro: Omit<Seguro, 'ID_Seguro'> & { ID_Seguro?: string },
  ): Promise<Seguro> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'Seguros',
      record: seguro,
    });
    return normalizeSeguro(asRecord(res.record));
  }

  async updateSeguro(seguro: Seguro): Promise<Seguro> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'Seguros',
      record: seguro,
    });
    return normalizeSeguro(asRecord(res.record));
  }

  async deleteSeguro(idSeguro: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'Seguros',
      id: idSeguro,
    });
  }

  // Registros_Combustible
  async createRegistroCombustible(
    registro: Omit<RegistroCombustible, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroCombustible> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'Registros_Combustible',
      record: registro,
    });
    return normalizeRegistroCombustible(asRecord(res.record));
  }

  async updateRegistroCombustible(
    registro: RegistroCombustible,
  ): Promise<RegistroCombustible> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'Registros_Combustible',
      record: registro,
    });
    return normalizeRegistroCombustible(asRecord(res.record));
  }

  async deleteRegistroCombustible(idRegistro: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'Registros_Combustible',
      id: idRegistro,
    });
  }

  // Registros_Bidones
  async createRegistroBidon(
    registro: Omit<RegistroBidon, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroBidon> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'Registros_Bidones',
      record: registro,
    });
    return normalizeRegistroBidon(asRecord(res.record));
  }

  async updateRegistroBidon(registro: RegistroBidon): Promise<RegistroBidon> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'Registros_Bidones',
      record: registro,
    });
    return normalizeRegistroBidon(asRecord(res.record));
  }

  async deleteRegistroBidon(idRegistro: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'Registros_Bidones',
      id: idRegistro,
    });
  }

  // Registros_Gastos
  async createRegistroGasto(
    registro: Omit<RegistroGasto, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroGasto> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'Registros_Gastos',
      record: registro,
    });
    return normalizeRegistroGasto(asRecord(res.record));
  }

  async updateRegistroGasto(registro: RegistroGasto): Promise<RegistroGasto> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'Registros_Gastos',
      record: registro,
    });
    return normalizeRegistroGasto(asRecord(res.record));
  }

  async deleteRegistroGasto(idRegistro: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'Registros_Gastos',
      id: idRegistro,
    });
  }

  // Registros_Mantenimiento
  async createRegistroMantenimiento(
    registro: Omit<RegistroMantenimiento, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroMantenimiento> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'Registros_Mantenimiento',
      record: registro,
    });
    return normalizeRegistroMantenimiento(asRecord(res.record));
  }

  async updateRegistroMantenimiento(
    registro: RegistroMantenimiento,
  ): Promise<RegistroMantenimiento> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'Registros_Mantenimiento',
      record: registro,
    });
    return normalizeRegistroMantenimiento(asRecord(res.record));
  }

  async deleteRegistroMantenimiento(idRegistro: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'Registros_Mantenimiento',
      id: idRegistro,
    });
  }

  // Usuarios
  async createUsuario(
    usuario: Omit<UsuarioSistema, 'ID_USUARIO'> & { ID_USUARIO?: string },
  ): Promise<UsuarioSistema> {
    const res = await this.postAction({
      action: 'create',
      sheet: 'CAT_USUARIOS',
      record: usuario,
    });
    return normalizeUsuario(asRecord(res.record));
  }

  async updateUsuario(usuario: UsuarioSistema): Promise<UsuarioSistema> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'CAT_USUARIOS',
      record: usuario,
    });
    return normalizeUsuario(asRecord(res.record));
  }

  async updateUserPin(userId: string, newPin: string): Promise<UsuarioSistema> {
    const res = await this.postAction({
      action: 'update',
      sheet: 'CAT_USUARIOS',
      record: {
        ID_USUARIO: userId,
        PIN_ACCESO: newPin,
      },
    });
    return normalizeUsuario(asRecord(res.record));
  }

  async deleteUsuario(userId: string): Promise<void> {
    await this.postAction({
      action: 'delete',
      sheet: 'CAT_USUARIOS',
      id: userId,
    });
  }

  async uploadAttachment(
    file: File,
    category: AttachmentCategory,
  ): Promise<UploadAttachmentResult> {
    this.assertWritable();
    validateAttachmentFile(file);

    const base64Data = await encodeFileToBase64(file);
    const response = await this.fetchImpl(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        token: this.apiToken,
        action: 'uploadFile',
        fileName: file.name,
        mimeType: file.type,
        base64Data,
        category,
      }),
    });

    if (!response.ok) {
      throw new Error(`Error HTTP ${response.status} al subir archivo a Google Drive.`);
    }

    const parsed = (await response.json()) as AppsScriptUploadResponse;
    if (!parsed || parsed.ok !== true || !parsed.fileUrl) {
      throw new Error(parsed?.error || 'Google Apps Script no devolvió una URL de archivo.');
    }

    return {
      fileUrl: strVal(parsed.fileUrl),
      fileId: strVal(parsed.fileId),
      fileName: strVal(parsed.fileName, file.name),
    };
  }
}

export function resolveRepositoryConfig(env: RepositoryEnv): {
  isSheetsMode: boolean;
  sheetsReadOnly: boolean;
  baseUrl: string;
  apiToken: string;
} {
  const baseUrl = String(env.VITE_APPS_SCRIPT_URL ?? '').trim();
  const apiToken = String(env.VITE_API_TOKEN ?? '').trim();
  const isSheetsMode = baseUrl.length > 0 && apiToken.length > 0;
  const rawReadOnly = String(env.VITE_SHEETS_READ_ONLY ?? 'true').trim().toLowerCase();
  const sheetsReadOnly = isSheetsMode ? rawReadOnly !== 'false' : false;

  return {
    isSheetsMode,
    sheetsReadOnly,
    baseUrl,
    apiToken,
  };
}

export function createDataRepository(
  env: RepositoryEnv = import.meta.env,
): RepositoryRuntimeInfo {
  const resolved = resolveRepositoryConfig(env);
  if (resolved.isSheetsMode) {
    return {
      repository: new SheetsRepository({
        baseUrl: resolved.baseUrl,
        apiToken: resolved.apiToken,
        readOnly: resolved.sheetsReadOnly,
      }),
      isSheetsMode: true,
      sheetsReadOnly: resolved.sheetsReadOnly,
    };
  }

  return {
    repository: new LocalStorageRepository(),
    isSheetsMode: false,
    sheetsReadOnly: false,
  };
}
