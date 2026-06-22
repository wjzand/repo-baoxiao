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

export interface Project {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  managerId?: string;
  status: 'active' | 'completed' | 'suspended';
  startDate?: string;
  endDate?: string;
  description?: string;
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

export type BudgetDimensionType = 'department' | 'category' | 'project' | 'quarter';

export type BudgetTransferType = 'department' | 'category' | 'project' | 'quarter_advance';

export type BudgetTransferStatus = 'draft' | 'submitted' | 'approving' | 'approved' | 'rejected' | 'revoked';

export interface BudgetTransferRequest {
  id: string;
  requestNo: string;
  transferType: BudgetTransferType;
  fromDimensionType: BudgetDimensionType;
  fromDimensionId: string;
  fromDimensionName?: string;
  toDimensionType: BudgetDimensionType;
  toDimensionId: string;
  toDimensionName?: string;
  fromAmount: number;
  toAmount: number;
  reason: string;
  expectedBenefit?: string;
  applicantId: string;
  applicantName?: string;
  status: BudgetTransferStatus;
  currentApprovalNode?: string;
  approvals?: Array<{
    id: string;
    approverId: string;
    approverName?: string;
    nodeName: string;
    result: ApprovalResult;
    opinion?: string;
    createdAt: string;
  }>;
  auditLog?: Array<{
    action: string;
    operatorId: string;
    operatorName?: string;
    timestamp: string;
    detail?: string;
  }>;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  executedAt?: string;
}

export interface BudgetVarianceAnalysis {
  id: string;
  dimensionType: BudgetDimensionType;
  dimensionId: string;
  dimensionName?: string;
  analysisDate: string;
  totalBudget: number;
  usedAmount: number;
  remainingAmount: number;
  consumptionRate: number;
  timeProgressRate: number;
  expectedOverrunDate?: string;
  varianceRate: number;
  varianceSources?: Array<{
    categoryId: string;
    categoryName?: string;
    amount: number;
    percentage: number;
  }>;
  topSpenders?: Array<{
    userId: string;
    userName?: string;
    amount: number;
  }>;
  suggestions?: Array<{
    type: 'cut' | 'balance' | 'expand';
    title: string;
    description: string;
    expectedImpact: string;
    riskWarning?: string;
    suggestedAction?: {
      transferFrom?: { dimensionType: BudgetDimensionType; dimensionId: string; dimensionName?: string };
      transferTo?: { dimensionType: BudgetDimensionType; dimensionId: string; dimensionName?: string };
      amount?: number;
    };
  }>;
  isRead: boolean;
  generatedAt: string;
}

export interface BudgetDraft {
  id: string;
  draftNo: string;
  year: number;
  generationMethod: 'auto' | 'manual';
  businessGrowthRate: number;
  strategicCoefficients?: Record<string, number>;
  newProjects?: Array<{
    name: string;
    departmentId: string;
    categoryId: string;
    estimatedAmount: number;
    description?: string;
  }>;
  draftData: Array<{
    departmentId: string;
    departmentName?: string;
    categoryId: string;
    categoryName?: string;
    historicalAvg: number;
    trendLine: number;
    suggestedBudget: number;
    adjustMin: number;
    adjustMax: number;
    finalBudget: number;
    q1Amount: number;
    q2Amount: number;
    q3Amount: number;
    q4Amount: number;
  }>;
  approvalStatus: 'draft' | 'submitted' | 'approving' | 'approved' | 'rejected';
  approvals?: Array<{
    id: string;
    approverId: string;
    approverName?: string;
    nodeName: string;
    result: ApprovalResult;
    opinion?: string;
    createdAt: string;
  }>;
  createdById: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  approvedAt?: string;
}

export interface BudgetConsumptionDetail {
  id: string;
  budgetId: string;
  reportId?: string;
  transferRequestId?: string;
  transferSource?: string;
  transferDestination?: string;
  amount: number;
  type: 'expense' | 'transfer_in' | 'transfer_out' | 'adjustment';
  createdAt: string;
}
