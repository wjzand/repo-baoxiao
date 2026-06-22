import { db } from './index';
import type {
  User,
  ExpenseReport,
  ExpenseItem,
  ApprovalRecord,
  Attachment,
  Budget,
  Notification,
  ExpenseReportWithDetails,
  BudgetWithDepartment,
  Department,
  ExpenseCategory,
  SystemConfig,
  ApprovalRule,
} from '../types';
import { generateId } from '../utils/format';
import { getApprovalChain } from '../utils/auth';

export const login = async (email: string, password: string): Promise<User | null> => {
  const user = await db.users.where('email').equals(email).first();
  if (user && user.password === password && user.status === 'active') {
    return user;
  }
  return null;
};

export const getUserById = async (id: string): Promise<User | undefined> => {
  return db.users.get(id);
};

export const getUsersByDepartment = async (departmentId: string): Promise<User[]> => {
  return db.users.where('departmentId').equals(departmentId).toArray();
};

export const getAllUsers = async (): Promise<User[]> => {
  return db.users.orderBy('createdAt').reverse().toArray();
};

export const getDepartments = async (): Promise<Department[]> => {
  return db.departments.orderBy('name').toArray();
};

export const getExpenseCategories = async (): Promise<ExpenseCategory[]> => {
  return db.expenseCategories.where('status').equals('active').toArray();
};

export const getExpenseReports = async (filters?: {
  applicantId?: string;
  departmentId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  keyword?: string;
}): Promise<ExpenseReportWithDetails[]> => {
  let query = db.expenseReports.orderBy('createdAt').reverse();

  if (filters?.applicantId) {
    query = query.filter(r => r.applicantId === filters.applicantId);
  }
  if (filters?.departmentId) {
    query = query.filter(r => r.departmentId === filters.departmentId);
  }
  if (filters?.status) {
    query = query.filter(r => r.status === filters.status);
  }
  if (filters?.startDate) {
    query = query.filter(r => r.expenseDate >= filters.startDate!);
  }
  if (filters?.endDate) {
    query = query.filter(r => r.expenseDate <= filters.endDate!);
  }
  if (filters?.keyword) {
    const kw = filters.keyword.toLowerCase();
    query = query.filter(r => 
      r.reportNo.toLowerCase().includes(kw) || 
      r.description.toLowerCase().includes(kw)
    );
  }

  const reports = await query.toArray();
  
  return Promise.all(reports.map(async report => {
    const [applicant, department, category, items, approvals, attachments] = await Promise.all([
      db.users.get(report.applicantId),
      db.departments.get(report.departmentId),
      db.expenseCategories.get(report.categoryId),
      db.expenseItems.where('reportId').equals(report.id).toArray(),
      db.approvalRecords.where('reportId').equals(report.id).sortBy('createdAt'),
      db.attachments.where('reportId').equals(report.id).toArray(),
    ]);

    return {
      ...report,
      applicantName: applicant?.name,
      departmentName: department?.name,
      categoryName: category?.name,
      items,
      approvals,
      attachments,
    };
  }));
};

export const getExpenseReportById = async (id: string): Promise<ExpenseReportWithDetails | undefined> => {
  const report = await db.expenseReports.get(id);
  if (!report) return undefined;

  const [applicant, department, category, items, approvals, attachments] = await Promise.all([
    db.users.get(report.applicantId),
    db.departments.get(report.departmentId),
    db.expenseCategories.get(report.categoryId),
    db.expenseItems.where('reportId').equals(report.id).toArray(),
    db.approvalRecords.where('reportId').equals(report.id).sortBy('createdAt'),
    db.attachments.where('reportId').equals(report.id).toArray(),
  ]);

  return {
    ...report,
    applicantName: applicant?.name,
    departmentName: department?.name,
    categoryName: category?.name,
    items,
    approvals,
    attachments,
  };
};

export const createExpenseReport = async (
  report: Omit<ExpenseReport, 'id' | 'createdAt' | 'updatedAt'>,
  items: Omit<ExpenseItem, 'id' | 'reportId' | 'createdAt'>[]
): Promise<ExpenseReport> => {
  const reportId = generateId();
  const now = new Date().toISOString();

  const newReport: ExpenseReport = {
    ...report,
    id: reportId,
    createdAt: now,
    updatedAt: now,
  };

  const newItems = items.map(item => ({
    ...item,
    id: generateId(),
    reportId,
    createdAt: now,
  }));

  await db.transaction('rw', [db.expenseReports, db.expenseItems], async () => {
    await db.expenseReports.add(newReport);
    if (newItems.length > 0) {
      await db.expenseItems.bulkAdd(newItems);
    }
  });

  return newReport;
};

export const updateExpenseReport = async (
  id: string,
  updates: Partial<ExpenseReport>,
  items?: Omit<ExpenseItem, 'id' | 'reportId' | 'createdAt'>[]
): Promise<void> => {
  const now = new Date().toISOString();

  await db.transaction('rw', [db.expenseReports, db.expenseItems], async () => {
    await db.expenseReports.update(id, { ...updates, updatedAt: now });
    
    if (items) {
      await db.expenseItems.where('reportId').equals(id).delete();
      const newItems = items.map(item => ({
        ...item,
        id: generateId(),
        reportId: id,
        createdAt: now,
      }));
      if (newItems.length > 0) {
        await db.expenseItems.bulkAdd(newItems);
      }
    }
  });
};

export const deleteExpenseReport = async (id: string): Promise<void> => {
  await db.transaction('rw', [db.expenseReports, db.expenseItems, db.approvalRecords, db.attachments], async () => {
    await db.expenseReports.delete(id);
    await db.expenseItems.where('reportId').equals(id).delete();
    await db.approvalRecords.where('reportId').equals(id).delete();
    await db.attachments.where('reportId').equals(id).delete();
  });
};

export const submitExpenseReport = async (id: string): Promise<void> => {
  const report = await db.expenseReports.get(id);
  if (!report) throw new Error('报销单不存在');

  const approvalChain = getApprovalChain(report.totalAmount);
  const now = new Date().toISOString();

  await db.transaction('rw', [db.expenseReports, db.notifications], async () => {
    await db.expenseReports.update(id, {
      status: 'department_approval',
      currentApprovalNode: approvalChain[0]?.nodeName || '部门经理审批',
      submittedAt: now,
      updatedAt: now,
    });

    const department = await db.departments.get(report.departmentId);
    if (department?.managerId) {
      await db.notifications.add({
        id: generateId(),
        userId: department.managerId,
        type: 'approval',
        title: '新的报销审批待处理',
        content: `${report.reportNo} 等待您的审批`,
        relatedId: id,
        read: false,
        createdAt: now,
      });
    }
  });
};

export const approveReport = async (
  reportId: string,
  approverId: string,
  opinion?: string
): Promise<void> => {
  const report = await db.expenseReports.get(reportId);
  if (!report) throw new Error('报销单不存在');

  const approvalChain = getApprovalChain(report.totalAmount);
  const currentApprovalIndex = approvalChain.findIndex(
    node => node.nodeName === report.currentApprovalNode
  );
  const now = new Date().toISOString();

  await db.transaction('rw', [db.expenseReports, db.approvalRecords, db.notifications, db.budgets], async () => {
    await db.approvalRecords.add({
      id: generateId(),
      reportId,
      approverId,
      nodeName: report.currentApprovalNode,
      result: 'approved',
      opinion,
      createdAt: now,
    });

    if (currentApprovalIndex === 0) {
      const budget = await db.budgets
        .where('[departmentId+year]')
        .equals([report.departmentId, new Date().getFullYear()])
        .first();
      if (budget) {
        await db.budgets.update(budget.id, {
          reservedAmount: budget.reservedAmount + report.totalAmount,
          updatedAt: now,
        });
      }
    }

    if (currentApprovalIndex < approvalChain.length - 1) {
      const nextNode = approvalChain[currentApprovalIndex + 1];
      await db.expenseReports.update(reportId, {
        status: nextNode.role === 'finance' ? 'finance_review' : 'department_approval',
        currentApprovalNode: nextNode.nodeName,
        updatedAt: now,
      });

      const nextApprovers = await db.users
        .filter(u => u.role === nextNode.role)
        .toArray();
      for (const approver of nextApprovers.slice(0, 1)) {
        await db.notifications.add({
          id: generateId(),
          userId: approver.id,
          type: 'approval',
          title: '新的报销审批待处理',
          content: `${report.reportNo} 等待您的审批`,
          relatedId: reportId,
          read: false,
          createdAt: now,
        });
      }
    } else {
      await db.expenseReports.update(reportId, {
        status: 'approved',
        currentApprovalNode: '等待打款',
        updatedAt: now,
      });
    }

    await db.notifications.add({
      id: generateId(),
      userId: report.applicantId,
      type: 'status_change',
      title: '报销审批状态更新',
      content: `${report.reportNo} 已通过审批`,
      relatedId: reportId,
      read: false,
      createdAt: now,
    });
  });
};

export const rejectReport = async (
  reportId: string,
  approverId: string,
  opinion: string
): Promise<void> => {
  const report = await db.expenseReports.get(reportId);
  if (!report) throw new Error('报销单不存在');

  const now = new Date().toISOString();

  await db.transaction('rw', [db.expenseReports, db.approvalRecords, db.notifications, db.budgets], async () => {
    await db.approvalRecords.add({
      id: generateId(),
      reportId,
      approverId,
      nodeName: report.currentApprovalNode,
      result: 'rejected',
      opinion,
      createdAt: now,
    });

    const budget = await db.budgets
      .where('[departmentId+year]')
      .equals([report.departmentId, new Date().getFullYear()])
      .first();
    if (budget && budget.reservedAmount >= report.totalAmount) {
      await db.budgets.update(budget.id, {
        reservedAmount: budget.reservedAmount - report.totalAmount,
        updatedAt: now,
      });
    }

    await db.expenseReports.update(reportId, {
      status: 'rejected',
      currentApprovalNode: '已驳回',
      updatedAt: now,
    });

    await db.notifications.add({
      id: generateId(),
      userId: report.applicantId,
      type: 'status_change',
      title: '报销被驳回',
      content: `${report.reportNo} 已被驳回，原因：${opinion}`,
      relatedId: reportId,
      read: false,
      createdAt: now,
    });
  });
};

export const confirmPayment = async (
  reportId: string,
  paymentMethod: string,
  transactionNo: string
): Promise<void> => {
  const report = await db.expenseReports.get(reportId);
  if (!report) throw new Error('报销单不存在');

  const now = new Date().toISOString();

  await db.transaction('rw', [db.expenseReports, db.budgets, db.notifications], async () => {
    await db.expenseReports.update(reportId, {
      status: 'paid',
      currentApprovalNode: '已打款',
      paidAt: now,
      paymentMethod,
      transactionNo,
      updatedAt: now,
    });

    const budget = await db.budgets
      .where('[departmentId+year]')
      .equals([report.departmentId, new Date().getFullYear()])
      .first();
    if (budget) {
      await db.budgets.update(budget.id, {
        usedAmount: budget.usedAmount + report.totalAmount,
        reservedAmount: Math.max(0, budget.reservedAmount - report.totalAmount),
        updatedAt: now,
      });
    }

    await db.notifications.add({
      id: generateId(),
      userId: report.applicantId,
      type: 'status_change',
      title: '报销已打款',
      content: `${report.reportNo} 已完成打款，请注意查收`,
      relatedId: reportId,
      read: false,
      createdAt: now,
    });
  });
};

export const transferApproval = async (
  reportId: string,
  approverId: string,
  targetUserId: string,
  opinion?: string
): Promise<void> => {
  const report = await db.expenseReports.get(reportId);
  if (!report) throw new Error('报销单不存在');

  const now = new Date().toISOString();

  await db.transaction('rw', [db.expenseReports, db.approvalRecords, db.notifications], async () => {
    await db.approvalRecords.add({
      id: generateId(),
      reportId,
      approverId,
      nodeName: report.currentApprovalNode,
      result: 'transferred',
      opinion,
      transferredToId: targetUserId,
      createdAt: now,
    });

    await db.notifications.add({
      id: generateId(),
      userId: targetUserId,
      type: 'approval',
      title: '收到转审通知',
      content: `${report.reportNo} 已被转审给您，请及时处理`,
      relatedId: reportId,
      read: false,
      createdAt: now,
    });

    await db.notifications.add({
      id: generateId(),
      userId: report.applicantId,
      type: 'status_change',
      title: '报销审批状态更新',
      content: `${report.reportNo} 已被转审`,
      relatedId: reportId,
      read: false,
      createdAt: now,
    });
  });
};

export const getBudgets = async (year?: number): Promise<BudgetWithDepartment[]> => {
  const query = year 
    ? db.budgets.where('year').equals(year)
    : db.budgets.orderBy('year');
  
  const budgets = await query.toArray();
  
  return Promise.all(budgets.map(async budget => {
    const department = await db.departments.get(budget.departmentId);
    return {
      ...budget,
      departmentName: department?.name,
    };
  }));
};

export const updateBudget = async (id: string, updates: Partial<Budget>): Promise<void> => {
  const now = new Date().toISOString();
  await db.budgets.update(id, { ...updates, updatedAt: now });
};

export const getNotifications = async (userId: string, unreadOnly: boolean = false): Promise<Notification[]> => {
  let notifications = await db.notifications
    .where('userId')
    .equals(userId)
    .sortBy('createdAt');
  
  if (unreadOnly) {
    notifications = notifications.filter(n => !n.read);
  }
  
  return notifications.reverse();
};

export const markNotificationRead = async (id: string): Promise<void> => {
  await db.notifications.update(id, { read: true });
};

export const markAllNotificationsRead = async (userId: string): Promise<void> => {
  const notifications = await db.notifications.where('userId').equals(userId).filter(n => !n.read).toArray();
  await db.transaction('rw', db.notifications, async () => {
    for (const n of notifications) {
      await db.notifications.update(n.id, { read: true });
    }
  });
};

export const getUnreadNotificationCount = async (userId: string): Promise<number> => {
  return db.notifications.where('userId').equals(userId).filter(n => !n.read).count();
};

export const getSystemConfig = async (): Promise<SystemConfig | undefined> => {
  return db.systemConfig.orderBy('id').first();
};

export const updateSystemConfig = async (updates: Partial<SystemConfig>): Promise<void> => {
  const config = await getSystemConfig();
  if (config) {
    await db.systemConfig.update(config.id, updates);
  }
};

export const getPendingApprovals = async (userId: string, userRole: string, departmentId?: string): Promise<ExpenseReportWithDetails[]> => {
  let reports: ExpenseReport[] = [];
  
  if (userRole === 'manager') {
    reports = await db.expenseReports
      .filter(r => r.status === 'department_approval' && r.departmentId === departmentId)
      .sortBy('createdAt');
  } else if (userRole === 'finance') {
    reports = await db.expenseReports
      .filter(r => r.status === 'finance_review' || r.status === 'approved')
      .sortBy('createdAt');
  } else if (userRole === 'executive') {
    reports = await db.expenseReports
      .filter(r => r.status === 'department_approval' && r.totalAmount > 500)
      .sortBy('createdAt');
  } else if (userRole === 'admin') {
    reports = await db.expenseReports
      .filter(r => r.status === 'department_approval' || r.status === 'finance_review')
      .sortBy('createdAt');
  }

  return Promise.all(reports.map(async report => {
    const [applicant, department, category] = await Promise.all([
      db.users.get(report.applicantId),
      db.departments.get(report.departmentId),
      db.expenseCategories.get(report.categoryId),
    ]);

    return {
      ...report,
      applicantName: applicant?.name,
      departmentName: department?.name,
      categoryName: category?.name,
    };
  }));
};

export const getStatistics = async (filters?: {
  departmentId?: string;
  startDate?: string;
  endDate?: string;
}) => {
  let reports = await db.expenseReports.filter(r => r.status === 'paid').toArray();
  
  if (filters?.departmentId) {
    reports = reports.filter(r => r.departmentId === filters.departmentId);
  }
  if (filters?.startDate) {
    reports = reports.filter(r => r.paidAt && r.paidAt >= filters.startDate!);
  }
  if (filters?.endDate) {
    reports = reports.filter(r => r.paidAt && r.paidAt <= filters.endDate!);
  }

  const totalAmount = reports.reduce((sum, r) => sum + r.totalAmount, 0);
  const count = reports.length;

  const byCategory: Record<string, number> = {};
  const byDepartment: Record<string, number> = {};
  const byMonth: Record<string, number> = {};

  for (const report of reports) {
    byCategory[report.categoryId] = (byCategory[report.categoryId] || 0) + report.totalAmount;
    byDepartment[report.departmentId] = (byDepartment[report.departmentId] || 0) + report.totalAmount;
    
    if (report.paidAt) {
      const month = report.paidAt.substring(0, 7);
      byMonth[month] = (byMonth[month] || 0) + report.totalAmount;
    }
  }

  return {
    totalAmount,
    count,
    byCategory,
    byDepartment,
    byMonth,
  };
};

export const createUser = async (user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> => {
  const id = generateId();
  const now = new Date().toISOString();
  const newUser = { ...user, id, createdAt: now, updatedAt: now };
  await db.users.add(newUser);
  return newUser;
};

export const updateUser = async (id: string, updates: Partial<User>): Promise<void> => {
  const now = new Date().toISOString();
  await db.users.update(id, { ...updates, updatedAt: now });
};

export const createDepartment = async (dept: Omit<Department, 'id' | 'createdAt' | 'updatedAt'>): Promise<Department> => {
  const id = generateId();
  const now = new Date().toISOString();
  const newDept = { ...dept, id, createdAt: now, updatedAt: now };
  await db.departments.add(newDept);
  return newDept;
};

export const updateDepartment = async (id: string, updates: Partial<Department>): Promise<void> => {
  const now = new Date().toISOString();
  await db.departments.update(id, { ...updates, updatedAt: now });
};

export const createCategory = async (cat: Omit<ExpenseCategory, 'id' | 'createdAt' | 'updatedAt'>): Promise<ExpenseCategory> => {
  const id = generateId();
  const now = new Date().toISOString();
  const newCat = { ...cat, id, createdAt: now, updatedAt: now };
  await db.expenseCategories.add(newCat);
  return newCat;
};

export const updateCategory = async (id: string, updates: Partial<ExpenseCategory>): Promise<void> => {
  const now = new Date().toISOString();
  await db.expenseCategories.update(id, { ...updates, updatedAt: now });
};

export const deleteCategory = async (id: string): Promise<void> => {
  await db.expenseCategories.delete(id);
};

export const getApprovalRules = async (): Promise<ApprovalRule[]> => {
  return db.approvalRules.orderBy('minAmount').toArray();
};

export const createApprovalRule = async (rule: Omit<ApprovalRule, 'id' | 'createdAt' | 'updatedAt'>): Promise<ApprovalRule> => {
  const id = generateId();
  const now = new Date().toISOString();
  const newRule = { ...rule, id, createdAt: now, updatedAt: now };
  await db.approvalRules.add(newRule);
  return newRule;
};

export const updateApprovalRule = async (id: string, updates: Partial<ApprovalRule>): Promise<void> => {
  const now = new Date().toISOString();
  await db.approvalRules.update(id, { ...updates, updatedAt: now });
};

export const deleteApprovalRule = async (id: string): Promise<void> => {
  await db.approvalRules.delete(id);
};

export const deleteDepartment = async (id: string): Promise<void> => {
  await db.departments.delete(id);
};

export const deleteUser = async (id: string): Promise<void> => {
  await db.users.delete(id);
};

export const resetUserPassword = async (id: string, newPassword: string): Promise<void> => {
  const now = new Date().toISOString();
  await db.users.update(id, { password: newPassword, updatedAt: now });
};
