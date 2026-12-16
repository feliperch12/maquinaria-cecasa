import { describe, expect, it } from 'vitest';
import { LocalStorageRepository } from './LocalStorageRepository';

function createMemoryStorage(): {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
} {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('LocalStorageRepository', () => {
  it('loads realistic CECASA seed dataset on first read', async () => {
    const repo = new LocalStorageRepository('test_db_seed', createMemoryStorage());
    const data = await repo.getAllData();

    expect(data.unidades.length).toBeGreaterThanOrEqual(8);
    expect(data.choferes.length).toBeGreaterThanOrEqual(6);
    expect(data.bidones.length).toBe(2);
    expect(data.registrosCombustible.length).toBeGreaterThanOrEqual(30);
    expect(data.usuarios.some((u) => u.EMAIL === 'frivera@equipocecasa.com')).toBe(true);
  });

  it('auto-populates Km_Anterior from unit Km_Actual and advances unit Km_Actual on fuel record creation', async () => {
    const repo = new LocalStorageRepository('test_db_fuel', createMemoryStorage());
    const initialData = await repo.getAllData();
    const jetta = initialData.unidades.find((u) => u.ID_Unidad === 'U-01');
    expect(jetta).toBeDefined();
    const initialKm = jetta?.Km_Actual ?? 0;

    const created = await repo.createRegistroCombustible({
      Fecha: '2026-12-16',
      Folio_Nota: 'CMB-9999',
      ID_Unidad: 'U-01',
      ID_Chofer: 'CH-01',
      Litros: 40,
      Precio: 24.7,
      Km_Actual: initialKm + 520,
      Km_Anterior: 0,
    });

    expect(created.Km_Anterior).toBe(initialKm);

    const updatedData = await repo.getAllData();
    const updatedJetta = updatedData.unidades.find((u) => u.ID_Unidad === 'U-01');
    expect(updatedJetta?.Km_Actual).toBe(initialKm + 520);
  });

  it('prevents deleting a Unidad or Chofer with child records, but allows deleting orphan ones', async () => {
    const repo = new LocalStorageRepository('test_db_delete', createMemoryStorage());

    await expect(repo.deleteUnidad('U-01')).rejects.toThrow(/registros asociados/i);
    await expect(repo.deleteChofer('CH-01')).rejects.toThrow(/asignaciones asociadas/i);

    const orphanUnit = await repo.createUnidad({
      Codigo: 'Z-99',
      Modelo: 'REMOLQUE PRUEBA',
      Fecha: '2026-12-16',
      Valor_Adquisicion: 50000,
      Razon_Social: 'CEC',
      Descripcion: 'Remolque temporal',
      Placas: 'N/A',
      No_Serie: 'REM-001',
      Area: 'Taller',
      Tipo_Unidad: 'Ligera',
      ID_Chofer: '',
      Tipo_Combustible: 'Gasolina Magna',
      Km_Inicial: 0,
      Km_Actual: 0,
      Valor_Mercado: 45000,
      Activo: true,
      Presupuesto: 0,
      Factura: 'FAC-TEMP',
    });

    await repo.deleteUnidad(orphanUnit.ID_Unidad);
    const afterDelete = await repo.getAllData();
    expect(afterDelete.unidades.some((u) => u.ID_Unidad === orphanUnit.ID_Unidad)).toBe(false);
  });
});
