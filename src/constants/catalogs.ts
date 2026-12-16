import type {
  AreaCatalogo,
  CoberturaSeguro,
  RazonSocial,
  RolSistema,
  TimeHorizon,
  TipoBidon,
  TipoCombustible,
  TipoGasto,
  TipoLicencia,
  TipoMantenimiento,
  TipoSangre,
  TipoSeguro,
  TipoUnidad,
  TipoVigencia,
} from '../types';

export const RAZONES_SOCIALES: readonly RazonSocial[] = ['CEC', 'FLA', 'IMP', 'JCC'] as const;

export const RAZON_SOCIAL_LABELS: Record<RazonSocial, string> = {
  CEC: 'Constructora CECASA (CEC)',
  FLA: 'Flotilla Arrendada (FLA)',
  IMP: 'Impulsora (IMP)',
  JCC: 'JCC Maquinaria (JCC)',
};

export const TIPOS_UNIDAD: readonly TipoUnidad[] = ['Ligera', 'Pesada', 'Camiones'] as const;

export const TIPOS_COMBUSTIBLE: readonly TipoCombustible[] = [
  'Diésel',
  'Gasolina Magna',
  'Gasolina Premium',
] as const;

export const TIPOS_LICENCIA: readonly TipoLicencia[] = ['Tipo A', 'Tipo B', 'Tipo C'] as const;

export const TIPOS_SANGRE: readonly TipoSangre[] = [
  'A+',
  'A-',
  'AB+',
  'AB-',
  'B+',
  'B-',
  'O+',
  'O-',
] as const;

export const AREAS_CATALOGO: readonly AreaCatalogo[] = [
  'Administración',
  'Altozano',
  'Bloquera',
  'Calidad',
  'Chivato',
  'Ciudad Natura',
  'Contador',
  'Encargos',
  'Garantías',
  'Maquinaria',
  'Operaciones',
  'Proyectos',
  'Puerta Dorada',
  'Suchitlán',
  'Taller',
  'Titulación',
  'Urbanización',
] as const;

export const TIPOS_BIDON: readonly TipoBidon[] = ['Diésel', 'Gasolina Magna'] as const;

export const TIPOS_SEGURO: readonly TipoSeguro[] = ['Amplia', 'Limitada'] as const;

export const TIPOS_VIGENCIA: readonly TipoVigencia[] = [
  'Anual',
  'Semestral',
  'Trimestral',
  'Bimestral',
  'Mensual',
] as const;

export const COBERTURAS_SEGURO: readonly CoberturaSeguro[] = [
  'Asistencia Legal',
  'Asistencia Vial',
  'Cero Deducible',
  'Daños Materiales',
  'Gastos Médicos a Ocupantes',
  'Responsabilidad Civil',
  'Robo Parcial',
  'Robo Total',
  'Vehículo Sustituto',
] as const;

export const TIPOS_GASTO: readonly TipoGasto[] = [
  'Baterías',
  'Carrocería',
  'Documentación',
  'Llantas',
  'Limpieza',
  'Lubricantes',
  'Refacciones',
  'Reparaciones',
  'Seguros',
  'Servicios',
] as const;

export const TIPOS_MANTENIMIENTO: readonly TipoMantenimiento[] = [
  'Preventivo',
  'Correctivo',
] as const;

export const ROLES_SISTEMA: readonly RolSistema[] = [
  'Dirección General',
  'Dirección de Proyectos',
  'Control de Flotilla',
  'Consulta',
] as const;

export const TIME_HORIZONS: readonly TimeHorizon[] = ['1M', '3M', '6M', '12M', '18M'] as const;
