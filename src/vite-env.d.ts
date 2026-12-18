/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_ENV: string;
  readonly VITE_STORAGE_PREFIX: string;
  readonly VITE_API_BASE_URL: string;
  readonly VITE_GAS_MODE?: string;
  readonly VITE_APP_SURFACE?: 'public' | 'admin' | 'all';
  readonly VITE_GAS_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
