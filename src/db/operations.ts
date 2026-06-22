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
  Project,
  ExpenseCategory,
  SystemConfig,
  ApprovalRule,
  BudgetTransferRequest,
  BudgetVarianceAnalysis,
  BudgetDraft,
  BudgetDimensionType,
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

export const getProjects = async (filters?: { status?: string; departmentId?: string }): Promise<Project[]> => {
  let query = db.projects.orderBy('name');
  if (filters?.status) {
    query = db.projects.where('status').equals(filters.status) as any;
  }
  if (filters?.departmentId) {
    query = db.projects.where('departmentId').equals(filters.departmentId) as any;
  }
  return await query.toArray();
};

export const getBudgetBalance = async (
  dimensionType: BudgetDimensionType,
  dimensionId: string,
  year?: number
): Promise<{ totalAmount: number; usedAmount: number; remainingAmount: number }> => {
  const currentYear = year || new Date().getFullYear();
  
  if (dimensionType === 'department') {
    const budget = await db.budgets
      .where({ departmentId: dimensionId, year: currentYear })
      .first();
    if (budget) {
      return {
        totalAmount: budget.totalAmount,
        usedAmount: budget.usedAmount,
        remainingAmount: budget.totalAmount - budget.usedAmount - budget.reservedAmount,
      };
    }
  }
  
  const baseAmount = dimensionId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 100;
  const mockTotal = 50000 + (baseAmount % 200000);
  const mockUsed = Math.floor(mockTotal * (0.3 + Math.random() * 0.5));
  return {
    totalAmount: mockTotal,
    usedAmount: mockUsed,
    remainingAmount: mockTotal - mockUsed,
  };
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

export const generateTransferNo = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const random = Math.floor(Math.random() * 9000 + 1000);
  return `YT${y}${m}${random}`;
};

export const generateDraftNo = (year: number): string => {
  const random = Math.floor(Math.random() * 900 + 100);
  return `YA${year}${random}`;
};

export const getBudgetTransferRequests = async (filters?: {
  applicantId?: string;
  status?: string;
  transferType?: string;
}): Promise<BudgetTransferRequest[]> => {
  let reqs = await db.budgetTransferRequests.orderBy('createdAt').reverse().toArray();
  if (filters?.applicantId) {
    reqs = reqs.filter(r => r.applicantId === filters.applicantId);
  }
  if (filters?.status) {
    reqs = reqs.filter(r => r.status === filters.status);
  }
  if (filters?.transferType) {
    reqs = reqs.filter(r => r.transferType === filters.transferType);
  }
  return reqs;
};

export const getBudgetTransferRequestById = async (id: string): Promise<BudgetTransferRequest | undefined> => {
  return db.budgetTransferRequests.get(id);
};

export const createBudgetTransferRequest = async (
  data: Omit<BudgetTransferRequest, 'id' | 'requestNo' | 'createdAt' | 'updatedAt' | 'status'>
): Promise<BudgetTransferRequest> => {
  const now = new Date().toISOString();
  const request: BudgetTransferRequest = {
    id: generateId(),
    requestNo: generateTransferNo(),
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    auditLog: [
      { action: '创建申请', operatorId: data.applicantId, timestamp: now },
    ],
    ...data,
  };
  await db.budgetTransferRequests.add(request);
  return request;
};

export const updateBudgetTransferRequest = async (
  id: string,
  updates: Partial<BudgetTransferRequest>,
  operatorId: string
): Promise<void> => {
  const now = new Date().toISOString();
  const existing = await db.budgetTransferRequests.get(id);
  if (!existing) return;
  const auditLog = existing.auditLog || [];
  await db.budgetTransferRequests.update(id, {
    ...updates,
    updatedAt: now,
    auditLog: [...auditLog, { action: '修改申请', operatorId, timestamp: now }],
  });
};

export const submitBudgetTransferRequest = async (
  id: string,
  operatorId: string
): Promise<void> => {
  const now = new Date().toISOString();
  const existing = await db.budgetTransferRequests.get(id);
  if (!existing) return;
  const auditLog = existing.auditLog || [];
  await db.budgetTransferRequests.update(id, {
    status: 'submitted',
    submittedAt: now,
    currentApprovalNode: '待分配审批节点',
    updatedAt: now,
    auditLog: [...auditLog, { action: '提交审批', operatorId, timestamp: now }],
  });
};

export const approveBudgetTransferRequest = async (
  id: string,
  approverId: string,
  nodeName: string,
  opinion?: string
): Promise<void> => {
  const now = new Date().toISOString();
  const existing = await db.budgetTransferRequests.get(id);
  if (!existing) return;
  const approvals = existing.approvals || [];
  const auditLog = existing.auditLog || [];
  const newApproval = {
    id: generateId(),
    approverId,
    nodeName,
    result: 'approved' as const,
    opinion,
    createdAt: now,
  };
  const isLastApproval = approvals.filter(a => a.result === 'approved').length >= 1;
  const finalApprovals = [...approvals, newApproval];
  await db.budgetTransferRequests.update(id, {
    approvals: finalApprovals,
    status: isLastApproval ? 'approved' : 'approving',
    currentApprovalNode: isLastApproval ? '已完成' : '待下一节点审批',
    executedAt: isLastApproval ? now : undefined,
    updatedAt: now,
    auditLog: [...auditLog, { action: '审批通过', operatorId: approverId, timestamp: now, detail: `${nodeName}通过` }],
  });
  if (isLastApproval) {
    await executeBudgetTransfer(id);
  }
};

export const rejectBudgetTransferRequest = async (
  id: string,
  approverId: string,
  nodeName: string,
  opinion: string
): Promise<void> => {
  const now = new Date().toISOString();
  const existing = await db.budgetTransferRequests.get(id);
  if (!existing) return;
  const approvals = existing.approvals || [];
  const auditLog = existing.auditLog || [];
  await db.budgetTransferRequests.update(id, {
    approvals: [...approvals, {
      id: generateId(),
      approverId,
      nodeName,
      result: 'rejected' as const,
      opinion,
      createdAt: now,
    }],
    status: 'rejected',
    currentApprovalNode: '已驳回',
    updatedAt: now,
    auditLog: [...auditLog, { action: '审批驳回', operatorId: approverId, timestamp: now, detail: `${nodeName}驳回：${opinion}` }],
  });
};

export const executeBudgetTransfer = async (id: string): Promise<void> => {
  const req = await db.budgetTransferRequests.get(id);
  if (!req) return;
  if (req.fromDimensionType === 'department' && req.toDimensionType === 'department') {
    const fromBudget = await db.budgets
      .where({ departmentId: req.fromDimensionId })
      .first();
    const toBudget = await db.budgets
      .where({ departmentId: req.toDimensionId })
      .first();
    if (fromBudget && toBudget) {
      const now = new Date().toISOString();
      await db.budgets.update(fromBudget.id, {
        totalAmount: fromBudget.totalAmount - req.fromAmount,
        updatedAt: now,
      });
      await db.budgets.update(toBudget.id, {
        totalAmount: toBudget.totalAmount + req.toAmount,
        updatedAt: now,
      });
    }
  }
};

export const getBudgetVarianceAnalyses = async (filters?: {
  dimensionType?: string;
  dimensionId?: string;
  varianceRateGte?: number;
  unreadOnly?: boolean;
}): Promise<BudgetVarianceAnalysis[]> => {
  let list = await db.budgetVarianceAnalyses.orderBy('generatedAt').reverse().toArray();
  if (filters?.dimensionType) {
    list = list.filter(a => a.dimensionType === filters.dimensionType);
  }
  if (filters?.dimensionId) {
    list = list.filter(a => a.dimensionId === filters.dimensionId);
  }
  if (filters?.varianceRateGte !== undefined) {
    list = list.filter(a => Math.abs(a.varianceRate) >= filters.varianceRateGte!);
  }
  if (filters?.unreadOnly) {
    list = list.filter(a => !a.isRead);
  }
  return list;
};

export const markVarianceAnalysisRead = async (id: string): Promise<void> => {
  await db.budgetVarianceAnalyses.update(id, { isRead: true });
};

export const markAllVarianceAnalysesRead = async (): Promise<void> => {
  const list = await db.budgetVarianceAnalyses.where({ isRead: false }).toArray();
  for (const item of list) {
    await db.budgetVarianceAnalyses.update(item.id, { isRead: true });
  }
};

export const createBudgetVarianceAnalysis = async (
  data: Omit<BudgetVarianceAnalysis, 'id' | 'isRead' | 'generatedAt'>
): Promise<BudgetVarianceAnalysis> => {
  const now = new Date().toISOString();
  const analysis: BudgetVarianceAnalysis = {
    id: generateId(),
    isRead: false,
    generatedAt: now,
    ...data,
  };
  await db.budgetVarianceAnalyses.add(analysis);
  return analysis;
};

export const getBudgetDrafts = async (filters?: {
  year?: number;
  approvalStatus?: string;
  createdById?: string;
}): Promise<BudgetDraft[]> => {
  let list = await db.budgetDrafts.orderBy('createdAt').reverse().toArray();
  if (filters?.year !== undefined) {
    list = list.filter(d => d.year === filters.year);
  }
  if (filters?.approvalStatus) {
    list = list.filter(d => d.approvalStatus === filters.approvalStatus);
  }
  if (filters?.createdById) {
    list = list.filter(d => d.createdById === filters.createdById);
  }
  return list;
};

export const getBudgetDraftById = async (id: string): Promise<BudgetDraft | undefined> => {
  return db.budgetDrafts.get(id);
};

export const createBudgetDraft = async (
  data: Omit<BudgetDraft, 'id' | 'draftNo' | 'createdAt' | 'updatedAt' | 'approvalStatus'>
): Promise<BudgetDraft> => {
  const now = new Date().toISOString();
  const draft: BudgetDraft = {
    id: generateId(),
    draftNo: generateDraftNo(data.year),
    approvalStatus: 'draft',
    createdAt: now,
    updatedAt: now,
    approvals: [],
    ...data,
  };
  await db.budgetDrafts.add(draft);
  return draft;
};

export const updateBudgetDraft = async (
  id: string,
  updates: Partial<BudgetDraft>
): Promise<void> => {
  const now = new Date().toISOString();
  await db.budgetDrafts.update(id, {
    ...updates,
    updatedAt: now,
  });
};

export const deleteBudgetDraft = async (id: string): Promise<void> => {
  await db.budgetDrafts.delete(id);
};

export const submitBudgetDraft = async (id: string): Promise<void> => {
  const now = new Date().toISOString();
  await db.budgetDrafts.update(id, {
    approvalStatus: 'submitted',
    submittedAt: now,
    updatedAt: now,
  });
};

export const approveBudgetDraft = async (
  id: string,
  approverId: string,
  nodeName: string,
  opinion?: string
): Promise<void> => {
  const now = new Date().toISOString();
  const existing = await db.budgetDrafts.get(id);
  if (!existing) return;
  const approvals = existing.approvals || [];
  await db.budgetDrafts.update(id, {
    approvals: [...approvals, {
      id: generateId(),
      approverId,
      nodeName,
      result: 'approved' as const,
      opinion,
      createdAt: now,
    }],
    approvalStatus: 'approved',
    approvedAt: now,
    updatedAt: now,
  });
};

export const rejectBudgetDraft = async (
  id: string,
  approverId: string,
  nodeName: string,
  opinion: string
): Promise<void> => {
  const now = new Date().toISOString();
  const existing = await db.budgetDrafts.get(id);
  if (!existing) return;
  const approvals = existing.approvals || [];
  await db.budgetDrafts.update(id, {
    approvals: [...approvals, {
      id: generateId(),
      approverId,
      nodeName,
      result: 'rejected' as const,
      opinion,
      createdAt: now,
    }],
    approvalStatus: 'rejected',
    updatedAt: now,
  });
};
