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
  'Dirección de Proyectos',
  'Dirección General',
  'Jefe Administrativo',
  'Encargado de Flotilla',
] as const;

export interface RolePermissions {
  role: RolSistema;
  defaultRoute: '/' | '/operacion';
  canAccessInicio: boolean;
  canAccessFlotilla: boolean;
  canAccessTco: boolean;
  canAccessOperacion: boolean;
  canAccessReportes: boolean;
  canAccessAdmin: boolean;
  canManageUsers: boolean;
  canWrite: boolean;
  canImpersonate: boolean;
}

function normalizeRoleKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function normalizeRolSistema(raw: string | null | undefined): RolSistema {
  const key = normalizeRoleKey(String(raw ?? ''));

  if (
    key === 'direccion de proyectos' ||
    key === 'admin' ||
    key === 'administrador'
  ) {
    return 'Dirección de Proyectos';
  }

  if (key === 'direccion general' || key === 'director') {
    return 'Dirección General';
  }

  if (
    key === 'jefe administrativo' ||
    key === 'consulta' ||
    key === 'lectura' ||
    key === 'gerente'
  ) {
    return 'Jefe Administrativo';
  }

  if (
    key === 'encargado de flotilla' ||
    key === 'control de flotilla' ||
    key === 'operacion' ||
    key === 'operativo' ||
    key === 'jefe_area'
  ) {
    return 'Encargado de Flotilla';
  }

  return 'Jefe Administrativo';
}

export function getRolePermissions(rol: string | null | undefined): RolePermissions {
  const normalized = normalizeRolSistema(rol);

  switch (normalized) {
    case 'Dirección de Proyectos':
      return {
        role: normalized,
        defaultRoute: '/',
        canAccessInicio: true,
        canAccessFlotilla: true,
        canAccessTco: true,
        canAccessOperacion: true,
        canAccessReportes: true,
        canAccessAdmin: true,
        canManageUsers: true,
        canWrite: true,
        canImpersonate: true,
      };
    case 'Dirección General':
      return {
        role: normalized,
        defaultRoute: '/',
        canAccessInicio: true,
        canAccessFlotilla: true,
        canAccessTco: true,
        canAccessOperacion: false,
        canAccessReportes: true,
        canAccessAdmin: false,
        canManageUsers: false,
        canWrite: false,
        canImpersonate: false,
      };
    case 'Encargado de Flotilla':
      return {
        role: normalized,
        defaultRoute: '/operacion',
        canAccessInicio: true,
        canAccessFlotilla: true,
        canAccessTco: false,
        canAccessOperacion: true,
        canAccessReportes: true,
        canAccessAdmin: true,
        canManageUsers: false,
        canWrite: true,
        canImpersonate: false,
      };
    case 'Jefe Administrativo':
    default:
      return {
        role: 'Jefe Administrativo',
        defaultRoute: '/',
        canAccessInicio: true,
        canAccessFlotilla: true,
        canAccessTco: true,
        canAccessOperacion: true,
        canAccessReportes: true,
        canAccessAdmin: true,
        canManageUsers: false,
        canWrite: false,
        canImpersonate: false,
      };
  }
}

export const TIME_HORIZONS: readonly TimeHorizon[] = ['1M', '3M', '6M', '12M', '18M'] as const;
