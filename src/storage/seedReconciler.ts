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

function computeSeedHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function getEffectiveSeedVersion(): string {
  if (typeof document !== 'undefined') {
    const seedEl = document.getElementById('gas-seed');
    if (seedEl && seedEl.textContent) {
      return `${SEED_VERSION}:${computeSeedHash(seedEl.textContent)}`;
    }
  }
  return SEED_VERSION;
}

let hasReconciled = false;

export function reconcileSeedVersion(): void {
  if (hasReconciled) return;
  hasReconciled = true;

  const effectiveVersion = getEffectiveSeedVersion();
  const storedVersion = readStorageItem(STORAGE_KEYS.SEED_VERSION);
  if (storedVersion !== effectiveVersion) {
    // Write SEED_VERSION independently first
    writeStorageItem(STORAGE_KEYS.SEED_VERSION, effectiveVersion, false);
    // Clear only stale domain/app state (never AUTH_STATE or SEED_VERSION)
    removeStorageItem(STORAGE_KEYS.APP_STATE);
  }
}
