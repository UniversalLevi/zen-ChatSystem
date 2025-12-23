import { create } from 'zustand';
import { User } from '@/types';
import { api } from '@/lib/api';
import { socketClient } from '@/lib/socket';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  accessToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string, phone: string, username: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  error: null,
  accessToken: null,

  login: async (email: string, password: string) => {
    try {
      set({ isLoading: true, error: null });
      const response = await api.login(email, password);
      
      if (response.data) {
        set({
          user: response.data.user,
          isAuthenticated: true,
          isLoading: false,
          accessToken: api.getAccessToken(),
        });
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Login failed',
        isLoading: false,
      });
      throw err;
    }
  },

  register: async (email: string, password: string, displayName: string, phone: string, username: string) => {
    try {
      set({ isLoading: true, error: null });
      const response = await api.register(email, password, displayName, phone, username);
      
      if (response.data) {
        set({
          user: response.data.user,
          isAuthenticated: true,
          isLoading: false,
          accessToken: api.getAccessToken(),
        });
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Registration failed',
        isLoading: false,
      });
      throw err;
    }
  },

  logout: async () => {
    try {
      await api.logout();
    } finally {
      socketClient.disconnect();
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        accessToken: null,
      });
    }
  },

  checkAuth: async () => {
    try {
      set({ isLoading: true });
      const response = await api.getMe();
      
      if (response.success && response.data) {
        set({
          user: response.data,
          isAuthenticated: true,
          isLoading: false,
          accessToken: api.getAccessToken(),
        });
      } else {
        // Not authenticated or error response
        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          accessToken: null,
        });
      }
    } catch {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        accessToken: null,
      });
    }
  },

  clearError: () => set({ error: null }),
}));
