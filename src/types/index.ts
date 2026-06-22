export type UserRole = 'employee' | 'manager' | 'finance' | 'admin' | 'executive';

export type ExpenseStatus = 
  | 'draft' 
  | 'submitted' 
  | 'department_approval' 
  | 'finance_review' 
  | 'approved' 
  | 'rejected' 
  | 'paid';

export type ApprovalResult = 'approved' | 'rejected' | 'transferred';

export type NotificationType = 'approval' | 'status_change' | 'budget_warning' | 'system';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  departmentId: string;
  avatar?: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  name: string;
  managerId?: string;
  parentId?: string;
  budgetAccount: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  code: string;
  requiresInvoice: boolean;
  requiresProject: boolean;
  defaultBudgetAccount: string;
  parentId?: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseReport {
  id: string;
  reportNo: string;
  applicantId: string;
  departmentId: string;
  categoryId: string;
  totalAmount: number;
  projectId?: string;
  description: string;
  expenseDate: string;
  status: ExpenseStatus;
  currentApprovalNode: string;
  urgent: boolean;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  paidAt?: string;
  paymentMethod?: string;
  transactionNo?: string;
  entertainmentGuests?: string;
  entertainmentHeadcount?: number;
  travelOrigin?: string;
  travelDestination?: string;
}

export interface ExpenseItem {
  id: string;
  reportId: string;
  categoryId: string;
  amount: number;
  remark?: string;
  createdAt: string;
}

export interface ApprovalRecord {
  id: string;
  reportId: string;
  approverId: string;
  nodeName: string;
  result: ApprovalResult;
  opinion?: string;
  transferredToId?: string;
  createdAt: string;
}

export interface Attachment {
  id: string;
  reportId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
  uploadedAt: string;
}

export interface Budget {
  id: string;
  departmentId: string;
  year: number;
  totalAmount: number;
  q1Amount: number;
  q2Amount: number;
  q3Amount: number;
  q4Amount: number;
  usedAmount: number;
  reservedAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetAdjustment {
  id: string;
  budgetId: string;
  beforeAmount: number;
  afterAmount: number;
  adjustmentAmount: number;
  reason: string;
  operatorId: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  content: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export interface ApprovalRule {
  id: string;
  departmentId?: string;
  categoryId?: string;
  minAmount: number;
  maxAmount: number;
  approvalChain: { role: UserRole; order: number }[];
  createdAt: string;
  updatedAt: string;
}

export interface SystemConfig {
  id: string;
  companyName: string;
  logo?: string;
  fiscalYearStartMonth: number;
  reportNoPrefix: string;
  maxAttachmentSize: number;
  approvalTimeoutHours: number;
  budgetWarningThreshold: number;
  budgetCriticalThreshold: number;
}

export interface ExpenseReportWithDetails extends ExpenseReport {
  applicantName?: string;
  departmentName?: string;
  categoryName?: string;
  items?: ExpenseItem[];
  approvals?: ApprovalRecord[];
  attachments?: Attachment[];
}

export interface BudgetWithDepartment extends Budget {
  departmentName?: string;
}
