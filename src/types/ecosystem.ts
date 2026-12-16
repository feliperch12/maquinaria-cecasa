export type EcosystemAppStatus = 'active' | 'coming_soon';

export interface EcosystemApp {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  icon: string;
  status: EcosystemAppStatus;
  accent: string;
}

export interface EcosystemConfig {
  version: string;
  updatedAt: string;
  apps: EcosystemApp[];
}
