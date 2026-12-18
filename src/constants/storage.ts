const RAW_PREFIX = import.meta.env.VITE_STORAGE_PREFIX || 'cgms_';
export const STORAGE_PREFIX = RAW_PREFIX.endsWith('_') ? RAW_PREFIX : `${RAW_PREFIX}_`;

export const SEED_VERSION = '1.0.0';

export const STORAGE_KEYS = {
  SEED_VERSION: `${STORAGE_PREFIX}seed_version`,
  AUTH_STATE: `${STORAGE_PREFIX}auth_state`,
  APP_STATE: `${STORAGE_PREFIX}app_state`,
} as const;
