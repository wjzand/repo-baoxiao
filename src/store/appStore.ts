import { create } from 'zustand';
import type { Notification, SystemConfig } from '../types';
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  getSystemConfig,
} from '../db/operations';

interface AppState {
  sidebarCollapsed: boolean;
  notifications: Notification[];
  unreadCount: number;
  systemConfig: SystemConfig | null;
  loading: boolean;

  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;

  loadNotifications: (userId: string) => Promise<void>;
  loadUnreadCount: (userId: string) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: (userId: string) => Promise<void>;

  loadSystemConfig: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  sidebarCollapsed: false,
  notifications: [],
  unreadCount: 0,
  systemConfig: null,
  loading: false,

  toggleSidebar: () => {
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
  },

  setSidebarCollapsed: (collapsed: boolean) => {
    set({ sidebarCollapsed: collapsed });
  },

  loadNotifications: async (userId: string) => {
    set({ loading: true });
    try {
      const notifications = await getNotifications(userId);
      set({ notifications, loading: false });
    } catch (error) {
      set({ loading: false });
    }
  },

  loadUnreadCount: async (userId: string) => {
    try {
      const count = await getUnreadNotificationCount(userId);
      set({ unreadCount: count });
    } catch (error) {
      console.error('Failed to load unread count:', error);
    }
  },

  markAsRead: async (id: string) => {
    try {
      await markNotificationRead(id);
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  },

  markAllAsRead: async (userId: string) => {
    try {
      await markAllNotificationsRead(userId);
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
        unreadCount: 0,
      }));
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  },

  loadSystemConfig: async () => {
    try {
      const config = await getSystemConfig();
      if (config) {
        set({ systemConfig: config });
      }
    } catch (error) {
      console.error('Failed to load system config:', error);
    }
  },
}));

export default useAppStore;
