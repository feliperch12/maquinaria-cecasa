import { describe, expect, it } from 'vitest';
import { getRolePermissions, normalizeRolSistema } from '../constants/catalogs';
import { LocalStorageRepository } from './LocalStorageRepository';
import {
  createDataRepository,
  MAX_ATTACHMENT_BYTES,
  resolveRepositoryConfig,
  SHEETS_CACHE_KEY,
  SheetsRepository,
  type FetchLike,
  type StorageAdapter,
} from './SheetsRepository';

function createMemoryStorage(): StorageAdapter {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

function createJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('SheetsRepository', () => {
  it('blocks all writes in read-only mode (default)', async () => {
    const fetchMock: FetchLike = async () => createJsonResponse({ ok: true });
    const repo = new SheetsRepository({
      baseUrl: 'https://script.google.com/macros/s/test/exec',
      apiToken: 'secret-token',
      readOnly: true,
      storage: createMemoryStorage(),
      fetchImpl: fetchMock,
    });

    expect(repo.isReadOnly()).toBe(true);

    await expect(
      repo.createUnidad({
        Codigo: 'C-01',
        Modelo: 'HILUX',
        Fecha: '2026-12-16',
        Valor_Adquisicion: 450000,
        Razon_Social: 'CEC',
        Descripcion: 'Pickup',
        Placas: 'ABC-123',
        No_Serie: 'SN-1',
        Area: 'Maquinaria',
        Tipo_Unidad: 'Ligera',
        ID_Chofer: 'CH-01',
        Tipo_Combustible: 'Gasolina Magna',
        Km_Inicial: 0,
        Km_Actual: 100,
        Valor_Mercado: 420000,
        Activo: true,
        Presupuesto: 2500,
        Factura: 'F-1',
      }),
    ).rejects.toThrow(/Solo lectura/i);

    await expect(
      repo.updateBidon({
        ID_Bidon: 'BID-1',
        Codigo: 'BD-01',
        Nombre: 'Bidón Diesel',
        Tipo_Bidon: 'Diésel',
        ID_Encargado: 'CH-01',
      }),
    ).rejects.toThrow(/Solo lectura/i);

    await expect(repo.deleteRegistroGasto('RG-1')).rejects.toThrow(/Solo lectura/i);
  });

  it('fetches getAll, normalizes fields, and persists Stale-While-Revalidate cache', async () => {
    const storage = createMemoryStorage();
    const calls: string[] = [];

    const fetchMock: FetchLike = async (url) => {
      calls.push(url);
      return createJsonResponse({
        ok: true,
        data: {
          unidades: [
            {
              ID_Unidad: 'a1b2c3d4',
              Codigo: 'MQ-01',
              Modelo: 'CAT 320',
              Fecha: '2026-12-01',
              Valor_Adquisicion: '$1,500,000',
              Razon_Social: 'CEC',
              Descripcion: 'Excavadora',
              Placas: 'N/A',
              No_Serie: 'CAT320-99',
              Area: 'Maquinaria',
              Tipo_Unidad: 'Pesada',
              ID_Chofer: 'CH-01',
              Tipo_Combustible: 'Diésel',
              Km_Inicial: 100,
              Km_Actual: '250',
              Valor_Mercado: 1200000,
              Activo: 'TRUE',
              Presupuesto: 5000,
              Factura: 'F-100',
            },
          ],
          choferes: [],
          bidones: [],
          seguros: [],
          registrosCombustible: [],
          registrosBidones: [],
          registrosGastos: [],
          registrosMantenimiento: [],
          usuarios: [
            {
              ID_USUARIO: 'USR-001',
              NOMBRE_COMPLETO: 'Ing. Felipe Rivera',
              EMAIL: 'frivera@equipocecasa.com',
              ROL: 'Dirección de Proyectos',
              ACTIVO: 'Sí',
              PIN_ACCESO: '1234',
              AREA: 'Proyectos',
              ES_JEFE_AREA: 'true',
            },
          ],
        },
      });
    };

    const repo = new SheetsRepository({
      baseUrl: 'https://script.google.com/macros/s/test/exec',
      apiToken: 'tok-123',
      readOnly: true,
      storage,
      fetchImpl: fetchMock,
    });

    expect(repo.getCachedData()).toBeNull();

    const data = await repo.getAllData();
    expect(calls[0]).toContain('action=getAll');
    expect(calls[0]).toContain('token=tok-123');
    expect(data.unidades[0].Valor_Adquisicion).toBe(1500000);
    expect(data.unidades[0].Km_Actual).toBe(250);
    expect(data.unidades[0].Activo).toBe(true);
    expect(data.usuarios[0].ACTIVO).toBe(true);
    expect(data.usuarios[0].ES_JEFE_AREA).toBe(true);

    const cachedRaw = storage.getItem(SHEETS_CACHE_KEY);
    expect(cachedRaw).not.toBeNull();
    const cached = repo.getCachedData();
    expect(cached?.unidades[0].ID_Unidad).toBe('a1b2c3d4');
  });

  it('sends POST with text/plain;charset=utf-8 and token in JSON body when writable', async () => {
    let capturedInit: RequestInit | undefined;
    const fetchMock: FetchLike = async (_url, init) => {
      capturedInit = init;
      return createJsonResponse({
        ok: true,
        record: {
          ID_Bidon: 'ab12cd34',
          Codigo: 'BID-10',
          Nombre: 'Bidón Obra',
          Tipo_Bidon: 'Diésel',
          ID_Encargado: 'CH-01',
        },
      });
    };

    const repo = new SheetsRepository({
      baseUrl: 'https://script.google.com/macros/s/test/exec',
      apiToken: 'write-tok',
      readOnly: false,
      storage: createMemoryStorage(),
      fetchImpl: fetchMock,
    });

    const created = await repo.createBidon({
      Codigo: 'BID-10',
      Nombre: 'Bidón Obra',
      Tipo_Bidon: 'Diésel',
      ID_Encargado: 'CH-01',
    });

    expect(created.ID_Bidon).toBe('ab12cd34');
    expect(capturedInit?.method).toBe('POST');
    expect(capturedInit?.headers).toEqual({
      'Content-Type': 'text/plain;charset=utf-8',
    });
    const parsedBody = JSON.parse(String(capturedInit?.body)) as Record<string, unknown>;
    expect(parsedBody.token).toBe('write-tok');
    expect(parsedBody.action).toBe('create');
    expect(parsedBody.sheet).toBe('Bidones');
  });

  it('falls back to LocalStorageRepository when env vars are missing and defaults read-only to true', () => {
    const localRuntime = createDataRepository({});
    expect(localRuntime.isSheetsMode).toBe(false);
    expect(localRuntime.sheetsReadOnly).toBe(false);
    expect(localRuntime.repository).toBeInstanceOf(LocalStorageRepository);

    const readOnlySheets = resolveRepositoryConfig({
      VITE_APPS_SCRIPT_URL: 'https://script.google.com/macros/s/abc/exec',
      VITE_API_TOKEN: 'abc',
    });
    expect(readOnlySheets.isSheetsMode).toBe(true);
    expect(readOnlySheets.sheetsReadOnly).toBe(true);

    const writableSheets = resolveRepositoryConfig({
      VITE_APPS_SCRIPT_URL: 'https://script.google.com/macros/s/abc/exec',
      VITE_API_TOKEN: 'abc',
      VITE_SHEETS_READ_ONLY: 'false',
    });
    expect(writableSheets.isSheetsMode).toBe(true);
    expect(writableSheets.sheetsReadOnly).toBe(false);
  });

  it('validates uploadAttachment (readOnly, size > 8MB, invalid MIME) and posts uploadFile payload', async () => {
    const readOnlyRepo = new SheetsRepository({
      baseUrl: 'https://script.google.com/macros/s/test/exec',
      apiToken: 'tok',
      readOnly: true,
      storage: createMemoryStorage(),
      fetchImpl: async () => createJsonResponse({ ok: true }),
    });

    const validPdf = new File([new Uint8Array([37, 80, 68, 70])], 'poliza.pdf', {
      type: 'application/pdf',
    });
    await expect(readOnlyRepo.uploadAttachment(validPdf, 'Polizas')).rejects.toThrow(
      /Solo lectura/i,
    );

    const capturedBodies: Record<string, unknown>[] = [];
    const writableRepo = new SheetsRepository({
      baseUrl: 'https://script.google.com/macros/s/test/exec',
      apiToken: 'upload-tok',
      readOnly: false,
      storage: createMemoryStorage(),
      fetchImpl: async (_url, init) => {
        capturedBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return createJsonResponse({
          ok: true,
          fileUrl: 'https://drive.google.com/file/d/drv-123/view',
          fileId: 'drv-123',
          fileName: 'poliza.pdf',
        });
      },
    });

    const tooLarge = new File(
      [new Uint8Array(MAX_ATTACHMENT_BYTES + 1)],
      'pesado.pdf',
      { type: 'application/pdf' },
    );
    await expect(writableRepo.uploadAttachment(tooLarge, 'Polizas')).rejects.toThrow(/8 MB/i);

    const invalidType = new File(['abc'], 'script.exe', {
      type: 'application/x-msdownload',
    });
    await expect(writableRepo.uploadAttachment(invalidType, 'Facturas_Unidades')).rejects.toThrow(
      /Formato no permitido/i,
    );

    const uploaded = await writableRepo.uploadAttachment(validPdf, 'Polizas');
    expect(uploaded.fileUrl).toBe('https://drive.google.com/file/d/drv-123/view');
    expect(uploaded.fileName).toBe('poliza.pdf');
    expect(capturedBodies).toHaveLength(1);
    const body = capturedBodies[0];
    expect(body.action).toBe('uploadFile');
    expect(body.category).toBe('Polizas');
    expect(body.token).toBe('upload-tok');
    expect(typeof body.base64Data).toBe('string');
  });

  it('enforces 4 RBAC roles and legacy role fallbacks', () => {
    expect(normalizeRolSistema('Consulta')).toBe('Jefe Administrativo');
    expect(normalizeRolSistema('Operación')).toBe('Encargado de Flotilla');
    expect(normalizeRolSistema('Control de Flotilla')).toBe('Encargado de Flotilla');

    const diego = getRolePermissions('Encargado de Flotilla');
    expect(diego.defaultRoute).toBe('/operacion');
    expect(diego.canAccessTco).toBe(false);
    expect(diego.canAccessAdmin).toBe(true);
    expect(diego.canManageUsers).toBe(false);
    expect(diego.canWrite).toBe(true);
    expect(diego.canImpersonate).toBe(false);

    const flavio = getRolePermissions('Jefe Administrativo');
    expect(flavio.defaultRoute).toBe('/');
    expect(flavio.canAccessTco).toBe(true);
    expect(flavio.canAccessOperacion).toBe(true);
    expect(flavio.canAccessAdmin).toBe(true);
    expect(flavio.canManageUsers).toBe(false);
    expect(flavio.canWrite).toBe(false);

    const julio = getRolePermissions('Dirección General');
    expect(julio.defaultRoute).toBe('/');
    expect(julio.canAccessTco).toBe(true);
    expect(julio.canAccessOperacion).toBe(false);
    expect(julio.canAccessAdmin).toBe(false);
    expect(julio.canAccessReportes).toBe(true);
    expect(julio.canWrite).toBe(false);

    const felipe = getRolePermissions('Dirección de Proyectos');
    expect(felipe.defaultRoute).toBe('/');
    expect(felipe.canManageUsers).toBe(true);
    expect(felipe.canImpersonate).toBe(true);
    expect(felipe.canWrite).toBe(true);
  });
});
