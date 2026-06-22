import Dexie, { Table } from 'dexie';
import type {
  User,
  Department,
  ExpenseCategory,
  ExpenseReport,
  ExpenseItem,
  ApprovalRecord,
  Attachment,
  Budget,
  BudgetAdjustment,
  Notification,
  ApprovalRule,
  SystemConfig,
} from '../types';

export class AppDB extends Dexie {
  users!: Table<User, string>;
  departments!: Table<Department, string>;
  expenseCategories!: Table<ExpenseCategory, string>;
  expenseReports!: Table<ExpenseReport, string>;
  expenseItems!: Table<ExpenseItem, string>;
  approvalRecords!: Table<ApprovalRecord, string>;
  attachments!: Table<Attachment, string>;
  budgets!: Table<Budget, string>;
  budgetAdjustments!: Table<BudgetAdjustment, string>;
  notifications!: Table<Notification, string>;
  approvalRules!: Table<ApprovalRule, string>;
  systemConfig!: Table<SystemConfig, string>;

  constructor() {
    super('ExpenseManagementDB');
    this.version(1).stores({
      users: 'id, email, role, departmentId, status',
      departments: 'id, name, parentId, status',
      expenseCategories: 'id, code, parentId, status',
      expenseReports: 'id, reportNo, applicantId, departmentId, categoryId, status, currentApprovalNode, createdAt, submittedAt',
      expenseItems: 'id, reportId, categoryId',
      approvalRecords: 'id, reportId, approverId, createdAt',
      attachments: 'id, reportId, uploadedAt',
      budgets: 'id, departmentId, year',
      budgetAdjustments: 'id, budgetId, createdAt',
      notifications: 'id, userId, read, createdAt, type',
      approvalRules: 'id, departmentId, categoryId, minAmount, maxAmount',
      systemConfig: 'id',
    });
  }
}

export const db = new AppDB();

export default db;
