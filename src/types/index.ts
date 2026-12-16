export type RazonSocial = 'CEC' | 'FLA' | 'IMP' | 'JCC';

export type TipoUnidad = 'Ligera' | 'Pesada' | 'Camiones';

export type TipoCombustible = 'Diésel' | 'Gasolina Magna' | 'Gasolina Premium';

export type TipoLicencia = 'Tipo A' | 'Tipo B' | 'Tipo C';

export type TipoSangre = 'A+' | 'A-' | 'AB+' | 'AB-' | 'B+' | 'B-' | 'O+' | 'O-';

export type AreaCatalogo =
  | 'Administración'
  | 'Altozano'
  | 'Bloquera'
  | 'Calidad'
  | 'Chivato'
  | 'Ciudad Natura'
  | 'Contador'
  | 'Encargos'
  | 'Garantías'
  | 'Maquinaria'
  | 'Operaciones'
  | 'Proyectos'
  | 'Puerta Dorada'
  | 'Suchitlán'
  | 'Taller'
  | 'Titulación'
  | 'Urbanización';

export type TipoBidon = 'Diésel' | 'Gasolina Magna';

export type TipoSeguro = 'Amplia' | 'Limitada';

export type TipoVigencia = 'Anual' | 'Semestral' | 'Trimestral' | 'Bimestral' | 'Mensual';

export type CoberturaSeguro =
  | 'Asistencia Legal'
  | 'Asistencia Vial'
  | 'Cero Deducible'
  | 'Daños Materiales'
  | 'Gastos Médicos a Ocupantes'
  | 'Responsabilidad Civil'
  | 'Robo Parcial'
  | 'Robo Total'
  | 'Vehículo Sustituto';

export type TipoGasto =
  | 'Baterías'
  | 'Carrocería'
  | 'Documentación'
  | 'Llantas'
  | 'Limpieza'
  | 'Lubricantes'
  | 'Refacciones'
  | 'Reparaciones'
  | 'Seguros'
  | 'Servicios';

export type TipoMantenimiento = 'Preventivo' | 'Correctivo';

export type RolSistema =
  | 'Dirección de Proyectos'
  | 'Dirección General'
  | 'Jefe Administrativo'
  | 'Encargado de Flotilla';

export type AttachmentCategory =
  | 'Facturas_Unidades'
  | 'Polizas'
  | 'Licencias'
  | 'Comprobantes_Gastos'
  | 'Facturas_Mantenimiento';

export interface UploadAttachmentResult {
  fileUrl: string;
  fileName: string;
  fileId?: string;
}

export type TimeHorizon = '1M' | '3M' | '6M' | '12M' | '18M';

/** Pestaña: Unidades */
export interface Unidad {
  ID_Unidad: string;
  Codigo: string;
  Modelo: string;
  Fecha: string;
  Valor_Adquisicion: number;
  Razon_Social: RazonSocial;
  Descripcion: string;
  Placas: string;
  No_Serie: string;
  Area: AreaCatalogo;
  Tipo_Unidad: TipoUnidad;
  ID_Chofer: string;
  Tipo_Combustible: TipoCombustible;
  Km_Inicial: number;
  Km_Actual: number;
  Valor_Mercado: number;
  Activo: boolean;
  /** Presupuesto Semanal en MXN */
  Presupuesto: number;
  Factura: string;
}

/** Pestaña: Choferes */
export interface Chofer {
  ID_Chofer: string;
  Nombre_Completo: string;
  Fecha_Nacimiento: string;
  Domicilio: string;
  Fecha_Licencia: string;
  Tipo_Licencia: TipoLicencia;
  Tipo_Sangre: TipoSangre;
  Telefono: string;
  Area: AreaCatalogo;
  Licencia: string;
}

/** Pestaña: Bidones */
export interface Bidon {
  ID_Bidon: string;
  Codigo: string;
  Nombre: string;
  Tipo_Bidon: TipoBidon;
  ID_Encargado: string;
}

/** Pestaña: Seguros */
export interface Seguro {
  ID_Seguro: string;
  ID_Unidad: string;
  Aseguradora: string;
  Tipo_Seguro: TipoSeguro;
  Poliza: string;
  Fecha_Pago: string;
  Tipo_Vigencia: TipoVigencia;
  Vigencia: string;
  Compañia: string;
  Encargado: string;
  Telefono: string;
  Costo: number;
  Telefono_Emergencia: string;
  /** Lista separada por comas de las 9 coberturas */
  Tipo_Cobertura: string;
  Poliza_Archivo: string;
}

/** Pestaña: Registros_Combustible */
export interface RegistroCombustible {
  ID_Registro: string;
  Fecha: string;
  Folio_Nota: string;
  ID_Unidad: string;
  ID_Chofer: string;
  Litros: number;
  Precio: number;
  Km_Actual: number;
  Km_Anterior: number;
}

/** Pestaña: Registros_Bidones */
export interface RegistroBidon {
  ID_Registro: string;
  Fecha: string;
  Folio_Nota: string;
  ID_Bidon: string;
  ID_Encargado: string;
  Litros: number;
  Precio: number;
}

/** Pestaña: Registros_Gastos */
export interface RegistroGasto {
  ID_Registro: string;
  Fecha: string;
  ID_Unidad: string;
  Proveedor: string;
  Tipo: TipoGasto;
  Documento: string;
  Folio_Documento: string;
  Descripcion: string;
  Importe: number;
}

/** Pestaña: Registros_Mantenimiento */
export interface RegistroMantenimiento {
  ID_Registro: string;
  Fecha: string;
  ID_Unidad: string;
  Folio: string;
  Km_Actual: number;
  Tipo_Mantenimiento: TipoMantenimiento;
  Descripcion: string;
  Taller: string;
  Factura: string;
}

/** Pestaña: CAT_USUARIOS homologada Ecosistema v1.3.0 */
export interface UsuarioSistema {
  ID_USUARIO: string;
  NOMBRE_COMPLETO: string;
  EMAIL: string;
  ROL: RolSistema;
  ACTIVO: boolean;
  PIN_ACCESO: string;
  AREA: AreaCatalogo | string;
  ES_JEFE_AREA: boolean;
}

export interface MaquinariaDataset {
  unidades: Unidad[];
  choferes: Chofer[];
  bidones: Bidon[];
  seguros: Seguro[];
  registrosCombustible: RegistroCombustible[];
  registrosBidones: RegistroBidon[];
  registrosGastos: RegistroGasto[];
  registrosMantenimiento: RegistroMantenimiento[];
  usuarios: UsuarioSistema[];
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}
