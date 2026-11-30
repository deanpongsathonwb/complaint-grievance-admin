import { create } from 'zustand';
import { STORAGE_KEYS } from '../constants';
import type { UserAccount } from '../types/domain.types';
import { useAppStore } from './app.store';

interface StoredAuthPayload {
  user: UserAccount;
  sessionToken?: string;
}

function loadStoredSession(): StoredAuthPayload | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuthPayload | UserAccount;
    if ('user' in parsed && parsed.user) {
      return parsed;
    }
    if ('id' in parsed) {
      return { user: parsed };
    }
    return null;
  } catch {
    return null;
  }
}

interface AuthState {
  currentUser: UserAccount | null;
  sessionToken: string | null;
  login: (username: string, password: string) => UserAccount | null;
  validateCurrentSession: () => Promise<void>;
  logout: () => void;
}

const initialSession = loadStoredSession();

export const useAuthStore = create<AuthState>((set, get) => ({
  currentUser: initialSession?.user ?? null,
  sessionToken: initialSession?.sessionToken ?? null,
  login: (username, password) => {
    const liveUsers = useAppStore.getState().users;
    const matched = liveUsers.find(
      (u) => u.username === username.trim() && u.password === password
    );
    if (!matched) {
      return null;
    }
    const token = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      localStorage.setItem(
        STORAGE_KEYS.AUTH_SESSION,
        JSON.stringify({ user: matched, sessionToken: token })
      );
    } catch {
      // Ignore storage restrictions in sandboxed iframes
    }
    set({ currentUser: matched, sessionToken: token });
    return matched;
  },
  validateCurrentSession: async () => {
    const { currentUser } = get();
    if (!currentUser) return;

    const liveUsers = useAppStore.getState().users;
    const existsInLive = liveUsers.find((u) => u.id === currentUser.id);
    if (!existsInLive) {
      get().logout();
    }
  },
  logout: () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    } catch {
      // Ignore storage restrictions in sandboxed iframes
    }
    set({ currentUser: null, sessionToken: null });
  },
}));
