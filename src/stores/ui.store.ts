import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface UiState {
  toasts: ToastItem[];
  isSidebarCollapsed: boolean;
  isMobileSidebarOpen: boolean;
  addToast: (message: string, variant?: ToastVariant) => void;
  removeToast: (id: string) => void;
  toggleSidebarCollapse: () => void;
  setMobileSidebarOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  toasts: [],
  isSidebarCollapsed: false,
  isMobileSidebarOpen: false,

  addToast: (message, variant = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts, { id, message, variant }],
    }));
    window.setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 4000);
  },

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  toggleSidebarCollapse: () =>
    set((state) => ({
      isSidebarCollapsed: !state.isSidebarCollapsed,
    })),

  setMobileSidebarOpen: (open) => set({ isMobileSidebarOpen: open }),
}));
