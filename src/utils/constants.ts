import type { UserRole, ExpenseStatus, ApprovalResult, NotificationType } from '../types';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  employee: '普通员工',
  manager: '部门经理',
  finance: '财务人员',
  admin: '系统管理员',
  executive: '高级管理者',
};

export const USER_ROLE_COLORS: Record<UserRole, string> = {
  employee: 'blue',
  manager: 'cyan',
  finance: 'purple',
  admin: 'red',
  executive: 'gold',
};

export const EXPENSE_STATUS_LABELS: Record<ExpenseStatus, string> = {
  draft: '草稿',
  submitted: '已提交',
  department_approval: '部门审批中',
  finance_review: '财务审核中',
  approved: '已通过',
  rejected: '已驳回',
  paid: '已打款',
};

export const EXPENSE_STATUS_COLORS: Record<ExpenseStatus, string> = {
  draft: 'default',
  submitted: 'processing',
  department_approval: 'processing',
  finance_review: 'processing',
  approved: 'success',
  rejected: 'error',
  paid: 'success',
};

export const APPROVAL_RESULT_LABELS: Record<ApprovalResult, string> = {
  approved: '通过',
  rejected: '驳回',
  transferred: '转审',
};

export const APPROVAL_RESULT_COLORS: Record<ApprovalResult, string> = {
  approved: 'success',
  rejected: 'error',
  transferred: 'warning',
};

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  approval: '审批通知',
  status_change: '状态变更',
  budget_warning: '预算预警',
  system: '系统通知',
};

export const EXPENSE_CATEGORIES = [
  { code: 'travel', name: '差旅费', requiresInvoice: true, requiresProject: false },
  { code: 'transport', name: '交通费', requiresInvoice: true, requiresProject: false },
  { code: 'entertainment', name: '招待费', requiresInvoice: true, requiresProject: true },
  { code: 'office', name: '办公用品', requiresInvoice: true, requiresProject: false },
  { code: 'communication', name: '通讯费', requiresInvoice: true, requiresProject: false },
  { code: 'training', name: '培训费', requiresInvoice: true, requiresProject: true },
  { code: 'other', name: '其他', requiresInvoice: false, requiresProject: false },
];

export const PAYMENT_METHODS = [
  { value: 'bank_transfer', label: '银行转账' },
  { value: 'alipay', label: '支付宝' },
  { value: 'wechat', label: '微信支付' },
  { value: 'cash', label: '现金' },
];

export const APPROVAL_NODES = [
  { key: 'department_manager', label: '部门经理审批' },
  { key: 'vice_president', label: '分管副总审批' },
  { key: 'finance_director', label: '财务总监审批' },
  { key: 'finance_review', label: '财务审核' },
  { key: 'payment', label: '打款确认' },
];

export const ROUTER_PATHS = {
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
  EXPENSE_APPLY: '/expense/apply',
  EXPENSE_MY: '/expense/my',
  APPROVAL: '/approval',
  BUDGET: '/budget',
  BUDGET_OVERVIEW: '/budget/overview',
  BUDGET_TRANSFER: '/budget/transfer',
  BUDGET_VARIANCE: '/budget/variance',
  BUDGET_DRAFT: '/budget/draft',
  STATISTICS: '/statistics',
  SETTINGS: '/settings',
  SETTINGS_CATEGORIES: '/settings/categories',
  SETTINGS_APPROVAL_RULES: '/settings/approval-rules',
  SETTINGS_DEPARTMENTS: '/settings/departments',
  SETTINGS_USERS: '/settings/users',
  SETTINGS_BASIC: '/settings/basic',
} as const;

export const BUDGET_TRANSFER_TYPE_LABELS: Record<string, string> = {
  department: '部门间调剂',
  category: '费用类别间调剂',
  project: '项目间调剂',
  quarter_advance: '季度间预借',
};

export const BUDGET_DIMENSION_TYPE_LABELS: Record<string, string> = {
  department: '部门',
  category: '费用类别',
  project: '项目',
  quarter: '季度',
};

export const BUDGET_TRANSFER_STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  submitted: '已提交',
  approving: '审批中',
  approved: '已通过',
  rejected: '已驳回',
  revoked: '已撤销',
};

export const BUDGET_TRANSFER_STATUS_COLORS: Record<string, string> = {
  draft: 'default',
  submitted: 'processing',
  approving: 'processing',
  approved: 'success',
  rejected: 'error',
  revoked: 'warning',
};

export const BUDGET_DRAFT_STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  submitted: '已提交',
  approving: '审批中',
  approved: '已通过',
  rejected: '已驳回',
};

export const BUDGET_DRAFT_STATUS_COLORS: Record<string, string> = {
  draft: 'default',
  submitted: 'processing',
  approving: 'processing',
  approved: 'success',
  rejected: 'error',
};

export const VARIANCE_SUGGESTION_TYPE_LABELS: Record<string, string> = {
  cut: '削减方案',
  balance: '平衡方案',
  expand: '扩张方案',
};

export const VARIANCE_SUGGESTION_TYPE_COLORS: Record<string, string> = {
  cut: 'red',
  balance: 'blue',
  expand: 'green',
};

export const DEFAULT_SYSTEM_CONFIG = {
  companyName: '费用报销管理系统',
  fiscalYearStartMonth: 1,
  reportNoPrefix: 'BX',
  maxAttachmentSize: 10 * 1024 * 1024,
  approvalTimeoutHours: 48,
  budgetWarningThreshold: 70,
  budgetCriticalThreshold: 90,
};

export const STORAGE_KEYS = {
  CURRENT_USER: 'expense_current_user',
  REMEMBER_ME: 'expense_remember_me',
} as const;
