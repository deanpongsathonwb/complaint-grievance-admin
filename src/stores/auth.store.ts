import { create } from 'zustand';
import { STORAGE_KEYS } from '../constants/storage';
import type { UserRecord, UserRole } from '../types/common.types';
import usersSeed from '../seed/users.json';
import {
  readStorageItem,
  reconcileSeedVersion,
  removeStorageItem,
  writeStorageItem,
} from '../storage/seedReconciler';
import { isGasEnvironment } from '../utils/runtimeEnv';
import { clearProtectedImageCache } from '../utils/images';
import { useAppStore } from './app.store';
import { useUiStore } from './ui.store';

reconcileSeedVersion();

interface PersistedAuthState {
  currentUserId: string | null;
  sessionId?: string | null;
}

interface AuthResult {
  ok: boolean;
  reason?: 'invalid_credentials' | 'inactive_account';
}

interface GasAuthRun {
  withSuccessHandler?: (cb: (res: { ok?: boolean; sessionId?: string }) => void) => GasAuthRun;
  withFailureHandler?: (cb: () => void) => GasAuthRun;
  loginUserSession?: (identifier: string, password: string) => void;
  logoutUserSession?: (sessionId: string) => void;
}

function getGasRun(): GasAuthRun | undefined {
  const g = (globalThis as { google?: { script?: { run?: GasAuthRun } } }).google;
  return g?.script?.run;
}

interface AuthState {
  currentUser: UserRecord | null;
  sessionId: string | null;
  pendingSessionId: string | null;
  isAuthenticated: boolean;
  login: (identifier: string, password: string, availableUsers?: UserRecord[]) => AuthResult;
  loginWithServerResult: (user: UserRecord, sessionId: string) => void;
  logout: () => void;
  refreshUserFromStore: (users: UserRecord[], activeSessionIds?: string[]) => void;
  hasRole: (roles: UserRole[]) => boolean;
}

function loadInitialAuth(): { user: UserRecord | null; sessionId: string | null } {
  try {
    const raw = readStorageItem(STORAGE_KEYS.AUTH_STATE);
    if (!raw) return { user: null, sessionId: null };
    const parsed = JSON.parse(raw) as PersistedAuthState;
    if (!parsed.currentUserId) return { user: null, sessionId: null };

    const liveUsers = useAppStore.getState().users;
    const allUsers = isGasEnvironment()
      ? (Array.isArray(liveUsers) ? liveUsers : [])
      : (liveUsers && liveUsers.length > 0 ? liveUsers : (usersSeed as UserRecord[]));

    const targetId = String(parsed.currentUserId ?? '');
    const matched = allUsers.find(
      (u) => String(u.id ?? '') === targetId && String(u.status ?? '') === 'active'
    );
    return {
      user: matched ?? null,
      sessionId: matched ? (parsed.sessionId ?? null) : null,
    };
  } catch {
    return { user: null, sessionId: null };
  }
}

const initialAuth = loadInitialAuth();

export const useAuthStore = create<AuthState>((set, get) => ({
  currentUser: initialAuth.user,
  sessionId: initialAuth.sessionId,
  pendingSessionId: null,
  isAuthenticated: initialAuth.user !== null,

  login: (identifier, password, availableUsers) => {
    const normalized = String(identifier ?? '').trim().toLowerCase();
    const rawPassword = String(password ?? '');
    const liveUsers = useAppStore.getState().users;
    const pool = Array.isArray(availableUsers)
      ? availableUsers
      : isGasEnvironment()
        ? (Array.isArray(liveUsers) ? liveUsers : [])
        : (liveUsers && liveUsers.length > 0 ? liveUsers : (usersSeed as UserRecord[]));

    const matched = pool.find(
      (u) =>
        (String(u.username ?? '').trim().toLowerCase() === normalized ||
          String(u.email ?? '').trim().toLowerCase() === normalized) &&
        String(u.password ?? '') === rawPassword
    );

    if (!matched) {
      return { ok: false, reason: 'invalid_credentials' };
    }

    if (String(matched.status ?? '') !== 'active') {
      return { ok: false, reason: 'inactive_account' };
    }

    const updatedUser: UserRecord = {
      ...matched,
      lastLoginAt: new Date().toISOString(),
    };

    const localSessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const payload: PersistedAuthState = {
      currentUserId: String(updatedUser.id),
      sessionId: localSessionId,
    };
    writeStorageItem(STORAGE_KEYS.AUTH_STATE, JSON.stringify(payload), false);

    set({
      currentUser: updatedUser,
      sessionId: localSessionId,
      pendingSessionId: localSessionId,
      isAuthenticated: true,
    });

    try {
      const run = getGasRun();
      if (run?.loginUserSession) {
        const withSuccess = run.withSuccessHandler
          ? run.withSuccessHandler((res) => {
              if (res?.ok && res.sessionId) {
                const nextPayload: PersistedAuthState = {
                  currentUserId: String(updatedUser.id),
                  sessionId: res.sessionId,
                };
                writeStorageItem(STORAGE_KEYS.AUTH_STATE, JSON.stringify(nextPayload), false);
                set({ sessionId: res.sessionId, pendingSessionId: null });
              } else {
                set({ pendingSessionId: null });
              }
            })
          : run;
        const withFailure = withSuccess.withFailureHandler
          ? withSuccess.withFailureHandler(() => {
              set({ pendingSessionId: null });
            })
          : withSuccess;
        withFailure.loginUserSession?.(identifier, password);
      } else {
        set({ pendingSessionId: null });
      }
    } catch {
      set({ pendingSessionId: null });
    }

    return { ok: true };
  },

  loginWithServerResult: (user, sessionId) => {
    const payload: PersistedAuthState = {
      currentUserId: String(user.id),
      sessionId,
    };
    writeStorageItem(STORAGE_KEYS.AUTH_STATE, JSON.stringify(payload), false);
    set({
      currentUser: user,
      sessionId,
      pendingSessionId: null,
      isAuthenticated: true,
    });
  },

  logout: () => {
    const activeSessionId = get().sessionId;
    removeStorageItem(STORAGE_KEYS.AUTH_STATE);
    removeStorageItem(STORAGE_KEYS.APP_STATE);
    clearProtectedImageCache();
    useUiStore.getState().setMobileSidebarOpen(false);
    set({
      currentUser: null,
      sessionId: null,
      pendingSessionId: null,
      isAuthenticated: false,
    });
    try {
      const run = getGasRun();
      if (activeSessionId && run?.logoutUserSession) {
        run.logoutUserSession(activeSessionId);
      }
    } catch {
      // Ignore
    }
  },

  refreshUserFromStore: (users, activeSessionIds) => {
    const current = get().currentUser;
    if (!current) return;

    if (!Array.isArray(users) || users.length === 0) {
      if (isGasEnvironment()) {
        get().logout();
      }
      return;
    }

    const currentId = String(current.id ?? '');
    const fresh = users.find((u) => String(u.id ?? '') === currentId);
    if (!fresh || String(fresh.status ?? '') !== 'active') {
      get().logout();
      return;
    }

    const activeSid = get().sessionId;
    const pendingSid = get().pendingSessionId;
    if (
      isGasEnvironment() &&
      Array.isArray(activeSessionIds) &&
      activeSid &&
      activeSid !== pendingSid &&
      !activeSessionIds.includes(activeSid)
    ) {
      get().logout();
      return;
    }

    set({ currentUser: fresh });
  },

  hasRole: (roles) => {
    const user = get().currentUser;
    if (!user) return false;
    return roles.includes(user.role);
  },
}));
