import { normalizeRolSistema } from '../constants/catalogs';
import { createSeedDataset } from '../data/seedData';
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
  Unidad,
  UploadAttachmentResult,
  UsuarioSistema,
} from '../types';
import {
  encodeFileToBase64,
  validateAttachmentFile,
  type DataRepository,
} from './DataRepository';

export const MAQUINARIA_STORAGE_KEY = 'maquinaria_cecasa_db_v1';

interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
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

function cloneDataset(data: MaquinariaDataset): MaquinariaDataset {
  return {
    unidades: data.unidades.map((item) => ({ ...item })),
    choferes: data.choferes.map((item) => ({ ...item })),
    bidones: data.bidones.map((item) => ({ ...item })),
    seguros: data.seguros.map((item) => ({ ...item })),
    registrosCombustible: data.registrosCombustible.map((item) => ({ ...item })),
    registrosBidones: data.registrosBidones.map((item) => ({ ...item })),
    registrosGastos: data.registrosGastos.map((item) => ({ ...item })),
    registrosMantenimiento: data.registrosMantenimiento.map((item) => ({ ...item })),
    usuarios: data.usuarios.map((item) => ({
      ...item,
      ROL: normalizeRolSistema(item.ROL),
    })),
  };
}

function generateId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${random}`;
}

function isValidDataset(value: unknown): value is MaquinariaDataset {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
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

export class LocalStorageRepository implements DataRepository {
  private readonly storageKey: string;
  private readonly storage: StorageAdapter | null;
  private memoryCache: MaquinariaDataset | null = null;

  constructor(storageKey: string = MAQUINARIA_STORAGE_KEY, customStorage?: StorageAdapter | null) {
    this.storageKey = storageKey;
    this.storage = customStorage !== undefined ? customStorage : getBrowserStorage();
  }

  private readDb(): MaquinariaDataset {
    if (this.storage) {
      try {
        const raw = this.storage.getItem(this.storageKey);
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          if (isValidDataset(parsed)) {
            this.memoryCache = cloneDataset(parsed);
            return this.memoryCache;
          }
        }
      } catch {
        // Fallback a semilla si el JSON almacenado está corrupto.
      }
    }

    if (this.memoryCache) {
      return cloneDataset(this.memoryCache);
    }

    const seeded = createSeedDataset();
    this.writeDb(seeded);
    return cloneDataset(seeded);
  }

  private writeDb(data: MaquinariaDataset): void {
    const snapshot = cloneDataset(data);
    this.memoryCache = snapshot;
    if (this.storage) {
      try {
        this.storage.setItem(this.storageKey, JSON.stringify(snapshot));
      } catch {
        // Ignorar errores de cuota llena en almacenamiento local.
      }
    }
  }

  async getAllData(): Promise<MaquinariaDataset> {
    return this.readDb();
  }

  async resetToSeed(): Promise<MaquinariaDataset> {
    const seeded = createSeedDataset();
    this.writeDb(seeded);
    return cloneDataset(seeded);
  }

  // Unidades
  async createUnidad(
    unidad: Omit<Unidad, 'ID_Unidad'> & { ID_Unidad?: string },
  ): Promise<Unidad> {
    const db = this.readDb();
    const created: Unidad = {
      ...unidad,
      ID_Unidad: unidad.ID_Unidad?.trim() || generateId('U'),
    };
    db.unidades.push(created);
    this.writeDb(db);
    return { ...created };
  }

  async updateUnidad(unidad: Unidad): Promise<Unidad> {
    const db = this.readDb();
    const index = db.unidades.findIndex((u) => u.ID_Unidad === unidad.ID_Unidad);
    if (index === -1) {
      throw new Error(`No se encontró la unidad ${unidad.ID_Unidad}.`);
    }
    db.unidades[index] = { ...unidad };
    this.writeDb(db);
    return { ...unidad };
  }

  async deleteUnidad(idUnidad: string): Promise<void> {
    const db = this.readDb();
    const unidad = db.unidades.find((u) => u.ID_Unidad === idUnidad);
    if (!unidad) {
      throw new Error(`No se encontró la unidad ${idUnidad}.`);
    }

    const fuelCount = db.registrosCombustible.filter((r) => r.ID_Unidad === idUnidad).length;
    const gastoCount = db.registrosGastos.filter((r) => r.ID_Unidad === idUnidad).length;
    const mntCount = db.registrosMantenimiento.filter((r) => r.ID_Unidad === idUnidad).length;
    const seguroCount = db.seguros.filter((s) => s.ID_Unidad === idUnidad).length;

    const totalChildren = fuelCount + gastoCount + mntCount + seguroCount;
    if (totalChildren > 0) {
      throw new Error(
        `No es posible eliminar la unidad ${unidad.Codigo} (${unidad.Modelo}) porque tiene ${totalChildren} registros asociados (cargas, gastos, mantenimientos o pólizas).`,
      );
    }

    db.unidades = db.unidades.filter((u) => u.ID_Unidad !== idUnidad);
    this.writeDb(db);
  }

  // Choferes
  async createChofer(
    chofer: Omit<Chofer, 'ID_Chofer'> & { ID_Chofer?: string },
  ): Promise<Chofer> {
    const db = this.readDb();
    const created: Chofer = {
      ...chofer,
      ID_Chofer: chofer.ID_Chofer?.trim() || generateId('CH'),
    };
    db.choferes.push(created);
    this.writeDb(db);
    return { ...created };
  }

  async updateChofer(chofer: Chofer): Promise<Chofer> {
    const db = this.readDb();
    const index = db.choferes.findIndex((c) => c.ID_Chofer === chofer.ID_Chofer);
    if (index === -1) {
      throw new Error(`No se encontró el chofer ${chofer.ID_Chofer}.`);
    }
    db.choferes[index] = { ...chofer };
    this.writeDb(db);
    return { ...chofer };
  }

  async deleteChofer(idChofer: string): Promise<void> {
    const db = this.readDb();
    const chofer = db.choferes.find((c) => c.ID_Chofer === idChofer);
    if (!chofer) {
      throw new Error(`No se encontró el chofer ${idChofer}.`);
    }

    const assignedUnits = db.unidades.filter((u) => u.ID_Chofer === idChofer).length;
    const assignedBidones = db.bidones.filter((b) => b.ID_Encargado === idChofer).length;
    const fuelCount = db.registrosCombustible.filter((r) => r.ID_Chofer === idChofer).length;
    const bidonRegCount = db.registrosBidones.filter((r) => r.ID_Encargado === idChofer).length;

    const totalRefs = assignedUnits + assignedBidones + fuelCount + bidonRegCount;
    if (totalRefs > 0) {
      throw new Error(
        `No es posible eliminar al chofer ${chofer.Nombre_Completo} porque tiene ${totalRefs} registros o asignaciones asociadas.`,
      );
    }

    db.choferes = db.choferes.filter((c) => c.ID_Chofer !== idChofer);
    this.writeDb(db);
  }

  // Bidones
  async createBidon(
    bidon: Omit<Bidon, 'ID_Bidon'> & { ID_Bidon?: string },
  ): Promise<Bidon> {
    const db = this.readDb();
    const created: Bidon = {
      ...bidon,
      ID_Bidon: bidon.ID_Bidon?.trim() || generateId('BID'),
    };
    db.bidones.push(created);
    this.writeDb(db);
    return { ...created };
  }

  async updateBidon(bidon: Bidon): Promise<Bidon> {
    const db = this.readDb();
    const index = db.bidones.findIndex((b) => b.ID_Bidon === bidon.ID_Bidon);
    if (index === -1) {
      throw new Error(`No se encontró el bidón ${bidon.ID_Bidon}.`);
    }
    db.bidones[index] = { ...bidon };
    this.writeDb(db);
    return { ...bidon };
  }

  async deleteBidon(idBidon: string): Promise<void> {
    const db = this.readDb();
    const refs = db.registrosBidones.filter((r) => r.ID_Bidon === idBidon).length;
    if (refs > 0) {
      throw new Error(
        `No es posible eliminar el bidón ${idBidon} porque tiene ${refs} cargas registradas.`,
      );
    }
    db.bidones = db.bidones.filter((b) => b.ID_Bidon !== idBidon);
    this.writeDb(db);
  }

  // Seguros
  async createSeguro(
    seguro: Omit<Seguro, 'ID_Seguro'> & { ID_Seguro?: string },
  ): Promise<Seguro> {
    const db = this.readDb();
    const created: Seguro = {
      ...seguro,
      ID_Seguro: seguro.ID_Seguro?.trim() || generateId('SEG'),
    };
    db.seguros.push(created);
    this.writeDb(db);
    return { ...created };
  }

  async updateSeguro(seguro: Seguro): Promise<Seguro> {
    const db = this.readDb();
    const index = db.seguros.findIndex((s) => s.ID_Seguro === seguro.ID_Seguro);
    if (index === -1) {
      throw new Error(`No se encontró la póliza ${seguro.ID_Seguro}.`);
    }
    db.seguros[index] = { ...seguro };
    this.writeDb(db);
    return { ...seguro };
  }

  async deleteSeguro(idSeguro: string): Promise<void> {
    const db = this.readDb();
    db.seguros = db.seguros.filter((s) => s.ID_Seguro !== idSeguro);
    this.writeDb(db);
  }

  // Registros_Combustible (regla de negocio de odómetro)
  async createRegistroCombustible(
    registro: Omit<RegistroCombustible, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroCombustible> {
    const db = this.readDb();
    const unitIndex = db.unidades.findIndex((u) => u.ID_Unidad === registro.ID_Unidad);
    const unidad = unitIndex !== -1 ? db.unidades[unitIndex] : null;

    const kmAnterior =
      registro.Km_Anterior && registro.Km_Anterior > 0
        ? registro.Km_Anterior
        : unidad
          ? unidad.Km_Actual
          : 0;

    const created: RegistroCombustible = {
      ...registro,
      ID_Registro: registro.ID_Registro?.trim() || generateId('FC'),
      Km_Anterior: kmAnterior,
    };

    if (unidad && created.Km_Actual > unidad.Km_Actual) {
      db.unidades[unitIndex] = {
        ...unidad,
        Km_Actual: created.Km_Actual,
      };
    }

    db.registrosCombustible.push(created);
    this.writeDb(db);
    return { ...created };
  }

  async updateRegistroCombustible(
    registro: RegistroCombustible,
  ): Promise<RegistroCombustible> {
    const db = this.readDb();
    const index = db.registrosCombustible.findIndex(
      (r) => r.ID_Registro === registro.ID_Registro,
    );
    if (index === -1) {
      throw new Error(`No se encontró el registro de combustible ${registro.ID_Registro}.`);
    }

    db.registrosCombustible[index] = { ...registro };

    const unitIndex = db.unidades.findIndex((u) => u.ID_Unidad === registro.ID_Unidad);
    if (unitIndex !== -1 && registro.Km_Actual > db.unidades[unitIndex].Km_Actual) {
      db.unidades[unitIndex] = {
        ...db.unidades[unitIndex],
        Km_Actual: registro.Km_Actual,
      };
    }

    this.writeDb(db);
    return { ...registro };
  }

  async deleteRegistroCombustible(idRegistro: string): Promise<void> {
    const db = this.readDb();
    db.registrosCombustible = db.registrosCombustible.filter(
      (r) => r.ID_Registro !== idRegistro,
    );
    this.writeDb(db);
  }

  // Registros_Bidones
  async createRegistroBidon(
    registro: Omit<RegistroBidon, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroBidon> {
    const db = this.readDb();
    const created: RegistroBidon = {
      ...registro,
      ID_Registro: registro.ID_Registro?.trim() || generateId('RB'),
    };
    db.registrosBidones.push(created);
    this.writeDb(db);
    return { ...created };
  }

  async updateRegistroBidon(registro: RegistroBidon): Promise<RegistroBidon> {
    const db = this.readDb();
    const index = db.registrosBidones.findIndex((r) => r.ID_Registro === registro.ID_Registro);
    if (index === -1) {
      throw new Error(`No se encontró el registro de bidón ${registro.ID_Registro}.`);
    }
    db.registrosBidones[index] = { ...registro };
    this.writeDb(db);
    return { ...registro };
  }

  async deleteRegistroBidon(idRegistro: string): Promise<void> {
    const db = this.readDb();
    db.registrosBidones = db.registrosBidones.filter((r) => r.ID_Registro !== idRegistro);
    this.writeDb(db);
  }

  // Registros_Gastos
  async createRegistroGasto(
    registro: Omit<RegistroGasto, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroGasto> {
    const db = this.readDb();
    const created: RegistroGasto = {
      ...registro,
      ID_Registro: registro.ID_Registro?.trim() || generateId('RG'),
    };
    db.registrosGastos.push(created);
    this.writeDb(db);
    return { ...created };
  }

  async updateRegistroGasto(registro: RegistroGasto): Promise<RegistroGasto> {
    const db = this.readDb();
    const index = db.registrosGastos.findIndex((r) => r.ID_Registro === registro.ID_Registro);
    if (index === -1) {
      throw new Error(`No se encontró el registro de gasto ${registro.ID_Registro}.`);
    }
    db.registrosGastos[index] = { ...registro };
    this.writeDb(db);
    return { ...registro };
  }

  async deleteRegistroGasto(idRegistro: string): Promise<void> {
    const db = this.readDb();
    db.registrosGastos = db.registrosGastos.filter((r) => r.ID_Registro !== idRegistro);
    this.writeDb(db);
  }

  // Registros_Mantenimiento
  async createRegistroMantenimiento(
    registro: Omit<RegistroMantenimiento, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroMantenimiento> {
    const db = this.readDb();
    const created: RegistroMantenimiento = {
      ...registro,
      ID_Registro: registro.ID_Registro?.trim() || generateId('RM'),
    };
    db.registrosMantenimiento.push(created);

    const unitIndex = db.unidades.findIndex((u) => u.ID_Unidad === created.ID_Unidad);
    if (unitIndex !== -1 && created.Km_Actual > db.unidades[unitIndex].Km_Actual) {
      db.unidades[unitIndex] = {
        ...db.unidades[unitIndex],
        Km_Actual: created.Km_Actual,
      };
    }

    this.writeDb(db);
    return { ...created };
  }

  async updateRegistroMantenimiento(
    registro: RegistroMantenimiento,
  ): Promise<RegistroMantenimiento> {
    const db = this.readDb();
    const index = db.registrosMantenimiento.findIndex(
      (r) => r.ID_Registro === registro.ID_Registro,
    );
    if (index === -1) {
      throw new Error(`No se encontró el mantenimiento ${registro.ID_Registro}.`);
    }
    db.registrosMantenimiento[index] = { ...registro };
    this.writeDb(db);
    return { ...registro };
  }

  async deleteRegistroMantenimiento(idRegistro: string): Promise<void> {
    const db = this.readDb();
    db.registrosMantenimiento = db.registrosMantenimiento.filter(
      (r) => r.ID_Registro !== idRegistro,
    );
    this.writeDb(db);
  }

  // Usuarios
  async createUsuario(
    usuario: Omit<UsuarioSistema, 'ID_USUARIO'> & { ID_USUARIO?: string },
  ): Promise<UsuarioSistema> {
    const db = this.readDb();
    const created: UsuarioSistema = {
      ...usuario,
      ID_USUARIO: usuario.ID_USUARIO?.trim() || generateId('USR'),
    };
    db.usuarios.push(created);
    this.writeDb(db);
    return { ...created };
  }

  async updateUsuario(usuario: UsuarioSistema): Promise<UsuarioSistema> {
    const db = this.readDb();
    const index = db.usuarios.findIndex((u) => u.ID_USUARIO === usuario.ID_USUARIO);
    if (index === -1) {
      throw new Error(`No se encontró el usuario ${usuario.ID_USUARIO}.`);
    }
    db.usuarios[index] = { ...usuario };
    this.writeDb(db);
    return { ...usuario };
  }

  async updateUserPin(userId: string, newPin: string): Promise<UsuarioSistema> {
    const db = this.readDb();
    const index = db.usuarios.findIndex((u) => u.ID_USUARIO === userId);
    if (index === -1) {
      throw new Error(`No se encontró el usuario ${userId}.`);
    }
    const updated: UsuarioSistema = {
      ...db.usuarios[index],
      PIN_ACCESO: newPin,
    };
    db.usuarios[index] = updated;
    this.writeDb(db);
    return { ...updated };
  }

  async deleteUsuario(userId: string): Promise<void> {
    const db = this.readDb();
    db.usuarios = db.usuarios.filter((u) => u.ID_USUARIO !== userId);
    this.writeDb(db);
  }

  async uploadAttachment(
    file: File,
    category: AttachmentCategory,
  ): Promise<UploadAttachmentResult> {
    validateAttachmentFile(file);
    const base64Data = await encodeFileToBase64(file);
    return {
      fileUrl: `data:${file.type};base64,${base64Data}`,
      fileName: file.name,
      fileId: `local-${category}-${Date.now()}`,
    };
  }
}
