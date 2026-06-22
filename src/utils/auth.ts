import type { UserRole, User } from '../types';

export const hasPermission = (userRole: UserRole, allowedRoles: UserRole[]): boolean => {
  return allowedRoles.includes(userRole);
};

export const canViewAllData = (userRole: UserRole): boolean => {
  return ['finance', 'admin', 'executive'].includes(userRole);
};

export const canViewDepartmentData = (userRole: UserRole): boolean => {
  return ['manager', 'finance', 'admin', 'executive'].includes(userRole);
};

export const canApprove = (userRole: UserRole): boolean => {
  return ['manager', 'finance', 'admin', 'executive'].includes(userRole);
};

export const canManageBudget = (userRole: UserRole): boolean => {
  return ['finance', 'admin'].includes(userRole);
};

export const canAdjustBudget = (userRole: UserRole): boolean => {
  return ['admin', 'executive'].includes(userRole);
};

export const canConfirmPayment = (userRole: UserRole): boolean => {
  return ['finance'].includes(userRole);
};

export const canManageSettings = (userRole: UserRole): boolean => {
  return ['admin'].includes(userRole);
};

export const canViewStatistics = (userRole: UserRole): boolean => {
  return ['finance', 'admin', 'executive'].includes(userRole);
};

export const canApproveLargeAmount = (userRole: UserRole): boolean => {
  return ['executive'].includes(userRole);
};

export const getAllowedRoutes = (userRole: UserRole): string[] => {
  const commonRoutes = ['/dashboard', '/expense/apply', '/expense/my'];
  const routes: Record<UserRole, string[]> = {
    employee: [...commonRoutes],
    manager: [...commonRoutes, '/approval', '/budget'],
    finance: [...commonRoutes, '/approval', '/budget', '/statistics'],
    admin: [...commonRoutes, '/approval', '/budget', '/statistics', '/settings'],
    executive: [...commonRoutes, '/approval', '/statistics'],
  };
  return routes[userRole] || commonRoutes;
};

export const getSidebarMenu = (user: User | null) => {
  if (!user) return [];
  
  const menu = [
    { key: '/dashboard', label: '仪表盘', icon: 'LayoutDashboard', roles: ['employee', 'manager', 'finance', 'admin', 'executive'] },
    { key: '/expense/apply', label: '报销申请', icon: 'FilePlus', roles: ['employee', 'manager', 'finance', 'admin', 'executive'] },
    { key: '/expense/my', label: '我的报销', icon: 'FileText', roles: ['employee', 'manager', 'finance', 'admin', 'executive'] },
    { key: '/approval', label: '审批中心', icon: 'CheckSquare', roles: ['manager', 'finance', 'admin', 'executive'] },
    { key: '/budget', label: '预算管理', icon: 'PieChart', roles: ['manager', 'finance', 'admin'] },
    { key: '/statistics', label: '费用统计', icon: 'BarChart3', roles: ['finance', 'admin', 'executive'] },
    { key: '/settings', label: '系统设置', icon: 'Settings', roles: ['admin'] },
  ];
  
  return menu.filter(item => item.roles.includes(user.role));
};

export const getApprovalChain = (amount: number): { role: UserRole; nodeName: string }[] => {
  if (amount <= 500) {
    return [
      { role: 'manager', nodeName: '部门经理审批' },
      { role: 'finance', nodeName: '财务审核' },
    ];
  } else if (amount <= 2000) {
    return [
      { role: 'manager', nodeName: '部门经理审批' },
      { role: 'executive', nodeName: '分管副总审批' },
      { role: 'finance', nodeName: '财务审核' },
    ];
  } else {
    return [
      { role: 'manager', nodeName: '部门经理审批' },
      { role: 'executive', nodeName: '分管副总审批' },
      { role: 'executive', nodeName: '财务总监审批' },
      { role: 'finance', nodeName: '财务审核' },
    ];
  }
};
