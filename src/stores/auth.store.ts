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
import { useUiStore } from './ui.store';

reconcileSeedVersion();

interface PersistedAuthState {
  currentUserId: string | null;
}

interface AuthResult {
  ok: boolean;
  reason?: 'invalid_credentials' | 'inactive_account';
}

interface AuthState {
  currentUser: UserRecord | null;
  isAuthenticated: boolean;
  login: (identifier: string, password: string, availableUsers?: UserRecord[]) => AuthResult;
  logout: () => void;
  refreshUserFromStore: (users: UserRecord[]) => void;
  hasRole: (roles: UserRole[]) => boolean;
}

function loadInitialUser(): UserRecord | null {
  try {
    const raw = readStorageItem(STORAGE_KEYS.AUTH_STATE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedAuthState;
    if (!parsed.currentUserId) return null;
    const allUsers = usersSeed as UserRecord[];
    const matched = allUsers.find((u) => u.id === parsed.currentUserId && u.status === 'active');
    return matched ?? null;
  } catch {
    return null;
  }
}

const initialUser = loadInitialUser();

export const useAuthStore = create<AuthState>((set, get) => ({
  currentUser: initialUser,
  isAuthenticated: initialUser !== null,

  login: (identifier, password, availableUsers) => {
    const normalized = identifier.trim().toLowerCase();
    const pool = availableUsers && availableUsers.length > 0 ? availableUsers : (usersSeed as UserRecord[]);

    const matched = pool.find(
      (u) =>
        (u.username.toLowerCase() === normalized || u.email.toLowerCase() === normalized) &&
        u.password === password
    );

    if (!matched) {
      return { ok: false, reason: 'invalid_credentials' };
    }

    if (matched.status !== 'active') {
      return { ok: false, reason: 'inactive_account' };
    }

    // TODO: When integrating real Supabase Auth, handle mustChangePassword & 2FA/OAuth here.
    const updatedUser: UserRecord = {
      ...matched,
      lastLoginAt: new Date().toISOString(),
    };

    const payload: PersistedAuthState = { currentUserId: updatedUser.id };
    writeStorageItem(STORAGE_KEYS.AUTH_STATE, JSON.stringify(payload), false);

    set({
      currentUser: updatedUser,
      isAuthenticated: true,
    });

    return { ok: true };
  },

  logout: () => {
    removeStorageItem(STORAGE_KEYS.AUTH_STATE);
    useUiStore.getState().setMobileSidebarOpen(false);
    set({
      currentUser: null,
      isAuthenticated: false,
    });
  },

  refreshUserFromStore: (users) => {
    const current = get().currentUser;
    if (!current) return;
    const fresh = users.find((u) => u.id === current.id);
    if (!fresh || fresh.status !== 'active') {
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
