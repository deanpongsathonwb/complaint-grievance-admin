import { SEED_VERSION, STORAGE_KEYS } from '../constants/storage';

export function readStorageItem(key: string): string | null {
  try {
    const localVal = window.localStorage.getItem(key);
    if (localVal !== null) return localVal;
  } catch {
    // Ignore localStorage read errors and fall back to sessionStorage
  }
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorageItem(key: string, value: string, isDomainKey = false): void {
  try {
    window.localStorage.setItem(key, value);
    return;
  } catch {
    if (isDomainKey) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // In-memory fallback handled by Zustand stores
  }
}

export function removeStorageItem(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

let hasReconciled = false;

export function reconcileSeedVersion(): void {
  if (hasReconciled) return;
  hasReconciled = true;

  const storedVersion = readStorageItem(STORAGE_KEYS.SEED_VERSION);
  if (storedVersion !== SEED_VERSION) {
    // Write SEED_VERSION independently first
    writeStorageItem(STORAGE_KEYS.SEED_VERSION, SEED_VERSION, false);
    // Clear only stale domain/app state (never AUTH_STATE or SEED_VERSION)
    removeStorageItem(STORAGE_KEYS.APP_STATE);
  }
}
