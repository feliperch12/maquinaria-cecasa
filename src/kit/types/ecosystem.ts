/**
 * Tipos estrictos compartidos por todas las aplicaciones del Ecosistema CECASA.
 */

export type EcosystemAppStatus = 'active' | 'coming_soon';

export interface EcosystemApp {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  icon: string;
  status: EcosystemAppStatus;
  accent: string;
  allowedEmailHashes?: string[];
}

export interface EcosystemConfig {
  version: string;
  updatedAt: string;
  apps: EcosystemApp[];
}

export type RolUsuario =
  | 'ADMIN'
  | 'DIRECTOR'
  | 'GERENTE'
  | 'JEFE_AREA'
  | 'OPERATIVO'
  | 'LECTURA';

/**
 * Esquema estándar homologado de usuarios (8 columnas) compartido entre apps CECASA.
 */
export interface CatUsuario {
  ID_USUARIO: string;
  NOMBRE_COMPLETO: string;
  EMAIL: string;
  ROL: RolUsuario;
  ACTIVO: boolean;
  PIN_ACCESO: string;
  AREA: string;
  ES_JEFE_AREA: boolean;
}

export const CAT_USUARIO_COLUMNS = [
  'ID_USUARIO',
  'NOMBRE_COMPLETO',
  'EMAIL',
  'ROL',
  'ACTIVO',
  'PIN_ACCESO',
  'AREA',
  'ES_JEFE_AREA',
] as const;
