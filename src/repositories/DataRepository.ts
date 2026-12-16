import type {
  Bidon,
  Chofer,
  MaquinariaDataset,
  RegistroBidon,
  RegistroCombustible,
  RegistroGasto,
  RegistroMantenimiento,
  Seguro,
  Unidad,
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
}
