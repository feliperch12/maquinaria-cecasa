/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APPS_SCRIPT_URL?: string;
  readonly VITE_API_TOKEN?: string;
  readonly VITE_SHEETS_READ_ONLY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
