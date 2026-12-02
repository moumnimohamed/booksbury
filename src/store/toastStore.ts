import type { LucideIcon } from 'lucide-react-native';
import { create } from 'zustand';

export type Toast = {
  id: number;
  message: string;
  icon?: LucideIcon;
  /** Shown in a yellow chip after the message: "+5 XP". */
  reward?: string;
};

type ToastState = {
  activeToast: Toast | null;
};

type ToastActions = {
  show: (toast: Omit<Toast, 'id'>) => void;
  /** Hides the toast, unless a newer one replaced it. */
  hide: (id: number) => void;
};

/** The one glass toast shown at a time, drawn by `ToastHost` at the root. */
export const useToastStore = create<ToastState & ToastActions>()((set, get) => ({
  activeToast: null,
  show: (toast) => set({ activeToast: { ...toast, id: (get().activeToast?.id ?? 0) + 1 } }),
  hide: (id) => {
    if (get().activeToast?.id === id) set({ activeToast: null });
  },
}));

/** Shows a short glass message at the top of the screen, from anywhere (screens, stores, services). */
export const showToast = (message: string, options: Pick<Toast, 'icon' | 'reward'> = {}): void => {
  useToastStore.getState().show({ message, ...options });
};
