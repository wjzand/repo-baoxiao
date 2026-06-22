import { create } from 'zustand';
import type { User } from '../types';
import { login as dbLogin } from '../db/operations';
import { STORAGE_KEYS } from '../utils/constants';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<boolean>;
  logout: () => void;
  restoreSession: () => void;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  loading: true,

  login: async (email: string, password: string, remember: boolean = true) => {
    set({ loading: true });
    try {
      const user = await dbLogin(email, password);
      if (user) {
        set({ user, isAuthenticated: true, loading: false });
        if (remember) {
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
        }
        return true;
      }
      set({ loading: false });
      return false;
    } catch (error) {
      set({ loading: false });
      return false;
    }
  },

  logout: () => {
    set({ user: null, isAuthenticated: false });
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    localStorage.removeItem(STORAGE_KEYS.REMEMBER_ME);
  },

  restoreSession: () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (stored) {
        const user = JSON.parse(stored) as User;
        set({ user, isAuthenticated: true, loading: false });
        return;
      }
    } catch (error) {
      console.error('Failed to restore session:', error);
    }
    set({ loading: false });
  },

  setUser: (user: User) => {
    set({ user });
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
  },
}));

export default useAuthStore;
