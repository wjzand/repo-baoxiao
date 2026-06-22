import Dexie, { Table } from 'dexie';
import type {
  User,
  Department,
  Project,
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
  BudgetTransferRequest,
  BudgetVarianceAnalysis,
  BudgetDraft,
  BudgetConsumptionDetail,
} from '../types';

export class AppDB extends Dexie {
  users!: Table<User, string>;
  departments!: Table<Department, string>;
  projects!: Table<Project, string>;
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
  budgetTransferRequests!: Table<BudgetTransferRequest, string>;
  budgetVarianceAnalyses!: Table<BudgetVarianceAnalysis, string>;
  budgetDrafts!: Table<BudgetDraft, string>;
  budgetConsumptionDetails!: Table<BudgetConsumptionDetail, string>;

  constructor() {
    super('ExpenseManagementDB');
    this.version(2).stores({
      users: 'id, email, role, departmentId, status',
      departments: 'id, name, parentId, status',
      projects: 'id, departmentId, status, code, name',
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
      budgetTransferRequests: 'id, requestNo, transferType, fromDimensionType, fromDimensionId, toDimensionType, toDimensionId, status, applicantId, createdAt, submittedAt',
      budgetVarianceAnalyses: 'id, dimensionType, dimensionId, analysisDate, generatedAt',
      budgetDrafts: 'id, draftNo, year, approvalStatus, createdById, createdAt',
      budgetConsumptionDetails: 'id, budgetId, reportId, transferRequestId, type, createdAt',
    });
  }
}

export const db = new AppDB();

export default db;
