import { useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import {
  hasPermission,
  canViewAllData,
  canViewDepartmentData,
  canApprove,
  canManageBudget,
  canAdjustBudget,
  canConfirmPayment,
  canManageSettings,
  canViewStatistics,
  getAllowedRoutes,
  getSidebarMenu,
} from '../utils/auth';
import type { UserRole } from '../types';

export const usePermission = () => {
  const { user, isAuthenticated } = useAuthStore();

  const hasRole = (role: UserRole) => user?.role === role;

  const hasAnyRole = (roles: UserRole[]) => {
    if (!user) return false;
    return roles.includes(user.role);
  };

  const checkPermission = (allowedRoles: UserRole[]) => {
    if (!user) return false;
    return hasPermission(user.role, allowedRoles);
  };

  const allowedRoutes = useMemo(() => {
    if (!user) return [];
    return getAllowedRoutes(user.role);
  }, [user]);

  const sidebarMenu = useMemo(() => {
    return getSidebarMenu(user || null);
  }, [user]);

  return {
    user,
    isAuthenticated,
    hasRole,
    hasAnyRole,
    checkPermission,
    canViewAllData: user ? canViewAllData(user.role) : false,
    canViewDepartmentData: user ? canViewDepartmentData(user.role) : false,
    canApprove: user ? canApprove(user.role) : false,
    canManageBudget: user ? canManageBudget(user.role) : false,
    canAdjustBudget: user ? canAdjustBudget(user.role) : false,
    canConfirmPayment: user ? canConfirmPayment(user.role) : false,
    canManageSettings: user ? canManageSettings(user.role) : false,
    canViewStatistics: user ? canViewStatistics(user.role) : false,
    allowedRoutes,
    sidebarMenu,
  };
};

export default usePermission;
