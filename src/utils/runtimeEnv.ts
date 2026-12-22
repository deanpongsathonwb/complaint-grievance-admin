export function isGasEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as {
    __GAS_SURFACE__?: string;
    __GAS_CONSTANTS__?: unknown;
  };
  if (w.__GAS_SURFACE__ || w.__GAS_CONSTANTS__) return true;
  const g = (globalThis as { google?: { script?: { run?: unknown } } }).google;
  return Boolean(g?.script?.run);
}

export function isSetupRequired(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as {
    __GAS_SETUP_STATUS__?: { requiresSetup?: boolean };
  };
  return Boolean(w.__GAS_SETUP_STATUS__?.requiresSetup);
}

export function markSetupCompletedInWindow(): void {
  if (typeof window === 'undefined') return;
  const w = window as {
    __GAS_SETUP_STATUS__?: { requiresSetup?: boolean };
  };
  w.__GAS_SETUP_STATUS__ = { requiresSetup: false };
}
