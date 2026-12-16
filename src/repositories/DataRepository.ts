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

export interface DataRepository {
  getAllData(): Promise<MaquinariaDataset>;
  resetToSeed(): Promise<MaquinariaDataset>;

  // Unidades
  createUnidad(unidad: Omit<Unidad, 'ID_Unidad'> & { ID_Unidad?: string }): Promise<Unidad>;
  updateUnidad(unidad: Unidad): Promise<Unidad>;
  deleteUnidad(idUnidad: string): Promise<void>;

  // Choferes
  createChofer(chofer: Omit<Chofer, 'ID_Chofer'> & { ID_Chofer?: string }): Promise<Chofer>;
  updateChofer(chofer: Chofer): Promise<Chofer>;
  deleteChofer(idChofer: string): Promise<void>;

  // Bidones
  createBidon(bidon: Omit<Bidon, 'ID_Bidon'> & { ID_Bidon?: string }): Promise<Bidon>;
  updateBidon(bidon: Bidon): Promise<Bidon>;
  deleteBidon(idBidon: string): Promise<void>;

  // Seguros
  createSeguro(seguro: Omit<Seguro, 'ID_Seguro'> & { ID_Seguro?: string }): Promise<Seguro>;
  updateSeguro(seguro: Seguro): Promise<Seguro>;
  deleteSeguro(idSeguro: string): Promise<void>;

  // Registros_Combustible
  createRegistroCombustible(
    registro: Omit<RegistroCombustible, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroCombustible>;
  updateRegistroCombustible(registro: RegistroCombustible): Promise<RegistroCombustible>;
  deleteRegistroCombustible(idRegistro: string): Promise<void>;

  // Registros_Bidones
  createRegistroBidon(
    registro: Omit<RegistroBidon, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroBidon>;
  updateRegistroBidon(registro: RegistroBidon): Promise<RegistroBidon>;
  deleteRegistroBidon(idRegistro: string): Promise<void>;

  // Registros_Gastos
  createRegistroGasto(
    registro: Omit<RegistroGasto, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroGasto>;
  updateRegistroGasto(registro: RegistroGasto): Promise<RegistroGasto>;
  deleteRegistroGasto(idRegistro: string): Promise<void>;

  // Registros_Mantenimiento
  createRegistroMantenimiento(
    registro: Omit<RegistroMantenimiento, 'ID_Registro'> & { ID_Registro?: string },
  ): Promise<RegistroMantenimiento>;
  updateRegistroMantenimiento(registro: RegistroMantenimiento): Promise<RegistroMantenimiento>;
  deleteRegistroMantenimiento(idRegistro: string): Promise<void>;

  // Usuarios
  createUsuario(
    usuario: Omit<UsuarioSistema, 'ID_USUARIO'> & { ID_USUARIO?: string },
  ): Promise<UsuarioSistema>;
  updateUsuario(usuario: UsuarioSistema): Promise<UsuarioSistema>;
  updateUserPin(userId: string, newPin: string): Promise<UsuarioSistema>;
  deleteUsuario(userId: string): Promise<void>;

  // Archivos adjuntos (Google Drive)
  uploadAttachment(file: File, category: AttachmentCategory): Promise<UploadAttachmentResult>;
}

export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export function validateAttachmentFile(file: File): void {
  if (!file) {
    throw new Error('Selecciona un archivo válido para subir.');
  }
  const mime = String(file.type || '').trim().toLowerCase();
  const isAllowedMime = (ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(mime);
  if (!isAllowedMime) {
    throw new Error(
      'Formato no permitido. Solo se aceptan archivos PDF, JPG, PNG o WEBP.',
    );
  }
  if (file.size <= 0) {
    throw new Error('El archivo seleccionado está vacío.');
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error('El archivo supera el tamaño máximo permitido de 8 MB.');
  }
}

export async function encodeFileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
