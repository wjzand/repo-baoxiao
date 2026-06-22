import dayjs from 'dayjs';
import { db } from './index';
import type {
  User,
  Department,
  Project,
  ExpenseCategory,
  ExpenseReport,
  ExpenseItem,
  ApprovalRecord,
  Budget,
  Notification,
  SystemConfig,
  ApprovalRule,
  BudgetTransferRequest,
  BudgetVarianceAnalysis,
  BudgetDraft,
} from '../types';
import { generateId, generateReportNo } from '../utils/format';

const now = dayjs();

const departments: Department[] = [
  {
    id: 'dept-001',
    name: '技术研发部',
    managerId: 'user-002',
    budgetAccount: '6601-研发费用',
    status: 'active',
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'dept-002',
    name: '市场销售部',
    managerId: 'user-003',
    budgetAccount: '6601-销售费用',
    status: 'active',
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'dept-003',
    name: '财务管理部',
    managerId: 'user-004',
    budgetAccount: '6602-管理费用',
    status: 'active',
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'dept-004',
    name: '人力资源部',
    managerId: 'user-005',
    budgetAccount: '6602-管理费用',
    status: 'active',
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
];

const projects: Project[] = [
  { id: 'proj-001', name: 'ERP系统升级', code: 'ERP-2024', departmentId: 'dept-003', status: 'active', startDate: '2024-01-01', endDate: '2024-12-31', description: '企业资源规划系统全面升级', createdAt: now.toISOString(), updatedAt: now.toISOString() },
  { id: 'proj-002', name: '春季营销活动', code: 'MKT-SPRING', departmentId: 'dept-002', status: 'active', startDate: '2024-03-01', endDate: '2024-05-31', description: '2024年春季促销推广活动', createdAt: now.toISOString(), updatedAt: now.toISOString() },
  { id: 'proj-003', name: '新产品研发', code: 'RND-NEW', departmentId: 'dept-004', status: 'active', startDate: '2024-02-01', endDate: '2024-10-31', description: '新一代智能产品研发项目', createdAt: now.toISOString(), updatedAt: now.toISOString() },
  { id: 'proj-004', name: '员工培训计划', code: 'HR-TRAIN', departmentId: 'dept-001', status: 'active', startDate: '2024-01-01', endDate: '2024-12-31', description: '年度员工技能提升培训', createdAt: now.toISOString(), updatedAt: now.toISOString() },
  { id: 'proj-005', name: '办公区域改造', code: 'ADMIN-OFFICE', departmentId: 'dept-001', status: 'completed', startDate: '2023-09-01', endDate: '2024-02-28', description: '总部办公区装修改造', createdAt: now.toISOString(), updatedAt: now.toISOString() },
];

const users: User[] = [
  {
    id: 'user-001',
    name: '张三',
    email: 'zhangsan@example.com',
    phone: '13800138001',
    password: '123456',
    role: 'employee',
    departmentId: 'dept-001',
    status: 'active',
    createdAt: now.subtract(6, 'month').toISOString(),
    updatedAt: now.subtract(6, 'month').toISOString(),
  },
  {
    id: 'user-002',
    name: '李四',
    email: 'lisi@example.com',
    phone: '13800138002',
    password: '123456',
    role: 'manager',
    departmentId: 'dept-001',
    status: 'active',
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'user-003',
    name: '王五',
    email: 'wangwu@example.com',
    phone: '13800138003',
    password: '123456',
    role: 'manager',
    departmentId: 'dept-002',
    status: 'active',
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'user-004',
    name: '赵六',
    email: 'zhaoliu@example.com',
    phone: '13800138004',
    password: '123456',
    role: 'finance',
    departmentId: 'dept-003',
    status: 'active',
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'user-005',
    name: '钱七',
    email: 'qianqi@example.com',
    phone: '13800138005',
    password: '123456',
    role: 'manager',
    departmentId: 'dept-004',
    status: 'active',
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'user-006',
    name: '孙八',
    email: 'sunba@example.com',
    phone: '13800138006',
    password: '123456',
    role: 'admin',
    departmentId: 'dept-003',
    status: 'active',
    createdAt: now.subtract(2, 'year').toISOString(),
    updatedAt: now.subtract(2, 'year').toISOString(),
  },
  {
    id: 'user-007',
    name: '周总',
    email: 'zhouzong@example.com',
    phone: '13800138007',
    password: '123456',
    role: 'executive',
    departmentId: 'dept-002',
    status: 'active',
    createdAt: now.subtract(2, 'year').toISOString(),
    updatedAt: now.subtract(2, 'year').toISOString(),
  },
  {
    id: 'user-008',
    name: '吴九',
    email: 'wujiu@example.com',
    phone: '13800138008',
    password: '123456',
    role: 'employee',
    departmentId: 'dept-002',
    status: 'active',
    createdAt: now.subtract(8, 'month').toISOString(),
    updatedAt: now.subtract(8, 'month').toISOString(),
  },
  {
    id: 'user-009',
    name: '郑十',
    email: 'zhengshi@example.com',
    phone: '13800138009',
    password: '123456',
    role: 'employee',
    departmentId: 'dept-001',
    status: 'active',
    createdAt: now.subtract(4, 'month').toISOString(),
    updatedAt: now.subtract(4, 'month').toISOString(),
  },
  {
    id: 'user-010',
    name: '陈十一',
    email: 'chenshiyi@example.com',
    phone: '13800138010',
    password: '123456',
    role: 'employee',
    departmentId: 'dept-004',
    status: 'active',
    createdAt: now.subtract(3, 'month').toISOString(),
    updatedAt: now.subtract(3, 'month').toISOString(),
  },
];

const expenseCategories: ExpenseCategory[] = [
  { id: 'cat-001', name: '差旅费', code: 'travel', requiresInvoice: true, requiresProject: false, defaultBudgetAccount: '6601-差旅费', status: 'active', createdAt: now.subtract(2, 'year').toISOString(), updatedAt: now.subtract(2, 'year').toISOString() },
  { id: 'cat-002', name: '交通费', code: 'transport', requiresInvoice: true, requiresProject: false, defaultBudgetAccount: '6601-交通费', status: 'active', createdAt: now.subtract(2, 'year').toISOString(), updatedAt: now.subtract(2, 'year').toISOString() },
  { id: 'cat-003', name: '招待费', code: 'entertainment', requiresInvoice: true, requiresProject: true, defaultBudgetAccount: '6601-业务招待费', status: 'active', createdAt: now.subtract(2, 'year').toISOString(), updatedAt: now.subtract(2, 'year').toISOString() },
  { id: 'cat-004', name: '办公用品', code: 'office', requiresInvoice: true, requiresProject: false, defaultBudgetAccount: '6602-办公费', status: 'active', createdAt: now.subtract(2, 'year').toISOString(), updatedAt: now.subtract(2, 'year').toISOString() },
  { id: 'cat-005', name: '通讯费', code: 'communication', requiresInvoice: true, requiresProject: false, defaultBudgetAccount: '6602-通讯费', status: 'active', createdAt: now.subtract(2, 'year').toISOString(), updatedAt: now.subtract(2, 'year').toISOString() },
  { id: 'cat-006', name: '培训费', code: 'training', requiresInvoice: true, requiresProject: true, defaultBudgetAccount: '6602-职工教育经费', status: 'active', createdAt: now.subtract(2, 'year').toISOString(), updatedAt: now.subtract(2, 'year').toISOString() },
  { id: 'cat-007', name: '其他', code: 'other', requiresInvoice: false, requiresProject: false, defaultBudgetAccount: '6602-其他', status: 'active', createdAt: now.subtract(2, 'year').toISOString(), updatedAt: now.subtract(2, 'year').toISOString() },
];

const generateExpenseReports = (): { reports: ExpenseReport[]; items: ExpenseItem[]; approvals: ApprovalRecord[] } => {
  const reports: ExpenseReport[] = [];
  const items: ExpenseItem[] = [];
  const approvals: ApprovalRecord[] = [];
  const statuses: Array<'draft' | 'submitted' | 'department_approval' | 'finance_review' | 'approved' | 'rejected' | 'paid'> = ['draft', 'department_approval', 'finance_review', 'approved', 'rejected', 'paid', 'paid', 'approved', 'department_approval', 'paid'];

  for (let i = 0; i < 25; i++) {
    const reportId = generateId();
    const applicantId = users[Math.floor(Math.random() * users.length)].id;
    const applicant = users.find(u => u.id === applicantId)!;
    const categoryIndex = Math.floor(Math.random() * expenseCategories.length);
    const category = expenseCategories[categoryIndex];
    const status = statuses[i % statuses.length];
    const totalAmount = Math.round((Math.random() * 3000 + 100) * 100) / 100;
    const submittedAt = now.subtract(Math.floor(Math.random() * 60), 'day');
    const createdAt = submittedAt.subtract(Math.floor(Math.random() * 3), 'day');

    const report: ExpenseReport = {
      id: reportId,
      reportNo: generateReportNo(),
      applicantId,
      departmentId: applicant.departmentId,
      categoryId: category.id,
      totalAmount,
      description: `${category.name}报销申请 - ${submittedAt.format('YYYY年MM月DD日')}`,
      expenseDate: submittedAt.subtract(1, 'day').format('YYYY-MM-DD'),
      status,
      currentApprovalNode: status === 'department_approval' ? '部门经理审批' : status === 'finance_review' ? '财务审核' : status === 'approved' ? '等待打款' : status === 'paid' ? '已完成' : '草稿',
      urgent: Math.random() > 0.8,
      createdAt: createdAt.toISOString(),
      updatedAt: now.toISOString(),
      submittedAt: status !== 'draft' ? submittedAt.toISOString() : undefined,
      paidAt: status === 'paid' ? submittedAt.add(Math.floor(Math.random() * 7) + 3, 'day').toISOString() : undefined,
      paymentMethod: status === 'paid' ? ['bank_transfer', 'alipay', 'wechat'][Math.floor(Math.random() * 3)] : undefined,
      transactionNo: status === 'paid' ? `TXN${Date.now()}${i}` : undefined,
    };

    if (category.code === 'entertainment') {
      report.entertainmentGuests = ['客户公司代表', '供应商考察团', '合作伙伴', '新员工入职欢迎'][Math.floor(Math.random() * 4)];
      report.entertainmentHeadcount = Math.floor(Math.random() * 10) + 2;
    }
    if (category.code === 'travel') {
      report.travelOrigin = ['北京', '上海', '广州', '深圳'][Math.floor(Math.random() * 4)];
      report.travelDestination = ['杭州', '成都', '武汉', '西安'][Math.floor(Math.random() * 4)];
    }

    reports.push(report);

    const itemCount = Math.floor(Math.random() * 3) + 1;
    let remainingAmount = totalAmount;
    for (let j = 0; j < itemCount; j++) {
      const itemAmount = j === itemCount - 1 ? remainingAmount : Math.round((remainingAmount * Math.random()) * 100) / 100;
      remainingAmount = Math.round((remainingAmount - itemAmount) * 100) / 100;
      
      items.push({
        id: generateId(),
        reportId,
        categoryId: expenseCategories[Math.floor(Math.random() * expenseCategories.length)].id,
        amount: itemAmount,
        remark: `费用明细${j + 1}`,
        createdAt: createdAt.toISOString(),
      });
    }

    if (status !== 'draft' && status !== 'submitted') {
      const approvalNodes = [];
      if (totalAmount <= 500) {
        approvalNodes.push({ role: 'manager', name: '部门经理审批' });
        approvalNodes.push({ role: 'finance', name: '财务审核' });
      } else if (totalAmount <= 2000) {
        approvalNodes.push({ role: 'manager', name: '部门经理审批' });
        approvalNodes.push({ role: 'executive', name: '分管副总审批' });
        approvalNodes.push({ role: 'finance', name: '财务审核' });
      } else {
        approvalNodes.push({ role: 'manager', name: '部门经理审批' });
        approvalNodes.push({ role: 'executive', name: '分管副总审批' });
        approvalNodes.push({ role: 'executive', name: '财务总监审批' });
        approvalNodes.push({ role: 'finance', name: '财务审核' });
      }

      let approvalDate = submittedAt;
      for (let j = 0; j < approvalNodes.length; j++) {
        const node = approvalNodes[j];
        const approvers = users.filter(u => u.role === node.role && u.departmentId === applicant.departmentId);
        const approver = approvers.length > 0 ? approvers[0] : users.find(u => u.role === node.role)!;
        
        let result: 'approved' | 'rejected' | 'transferred' = 'approved';
        if (status === 'rejected' && j === approvalNodes.length - 1) {
          result = 'rejected';
        }

        approvals.push({
          id: generateId(),
          reportId,
          approverId: approver.id,
          nodeName: node.name,
          result,
          opinion: result === 'approved' ? '同意' : result === 'rejected' ? '费用不符合公司规定，请核实后重新提交' : '转请相关同事处理',
          createdAt: approvalDate.toISOString(),
        });

        approvalDate = approvalDate.add(Math.floor(Math.random() * 2) + 1, 'day');
        
        if (result === 'rejected') break;
      }
    }
  }

  return { reports, items, approvals };
};

const { reports: expenseReports, items: expenseItems, approvals: approvalRecords } = generateExpenseReports();

const currentYear = now.year();
const budgets: Budget[] = departments.map((dept, index) => {
  const totalAmount = (index + 1) * 100000;
  const q1 = totalAmount * 0.25;
  const q2 = totalAmount * 0.25;
  const q3 = totalAmount * 0.25;
  const q4 = totalAmount * 0.25;
  const usedAmount = Math.round(totalAmount * (0.5 + Math.random() * 0.3) * 100) / 100;
  const reservedAmount = Math.round(totalAmount * 0.1 * 100) / 100;

  return {
    id: `budget-${dept.id}`,
    departmentId: dept.id,
    year: currentYear,
    totalAmount,
    q1Amount: q1,
    q2Amount: q2,
    q3Amount: q3,
    q4Amount: q4,
    usedAmount,
    reservedAmount,
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.toISOString(),
  };
});

const notifications: Notification[] = [
  { id: generateId(), userId: 'user-002', type: 'approval', title: '新的报销审批待处理', content: '张三提交的差旅费报销申请等待您的审批', relatedId: expenseReports[0]?.id, read: false, createdAt: now.subtract(1, 'hour').toISOString() },
  { id: generateId(), userId: 'user-002', type: 'approval', title: '新的报销审批待处理', content: '郑十提交的招待费报销申请等待您的审批', relatedId: expenseReports[1]?.id, read: false, createdAt: now.subtract(3, 'hour').toISOString() },
  { id: generateId(), userId: 'user-004', type: 'budget_warning', title: '预算预警提醒', content: '技术研发部预算使用率已达85%，请注意控制', relatedId: 'dept-001', read: false, createdAt: now.subtract(5, 'hour').toISOString() },
  { id: generateId(), userId: 'user-001', type: 'status_change', title: '报销审批已通过', content: '您的交通费报销申请已通过财务审核', relatedId: expenseReports[3]?.id, read: true, createdAt: now.subtract(1, 'day').toISOString() },
  { id: generateId(), userId: 'user-001', type: 'status_change', title: '报销已打款', content: '您的差旅费报销已完成打款，请注意查收', relatedId: expenseReports[5]?.id, read: true, createdAt: now.subtract(3, 'day').toISOString() },
];

const approvalRules: ApprovalRule[] = [
  {
    id: 'rule-001',
    minAmount: 0,
    maxAmount: 500,
    approvalChain: [
      { role: 'manager', order: 1 },
      { role: 'finance', order: 2 },
    ],
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'rule-002',
    minAmount: 500.01,
    maxAmount: 2000,
    approvalChain: [
      { role: 'manager', order: 1 },
      { role: 'executive', order: 2 },
      { role: 'finance', order: 3 },
    ],
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
  {
    id: 'rule-003',
    minAmount: 2000.01,
    maxAmount: 999999999,
    approvalChain: [
      { role: 'manager', order: 1 },
      { role: 'executive', order: 2 },
      { role: 'executive', order: 3 },
      { role: 'finance', order: 4 },
    ],
    createdAt: now.subtract(1, 'year').toISOString(),
    updatedAt: now.subtract(1, 'year').toISOString(),
  },
];

const systemConfig: SystemConfig = {
  id: 'config-001',
  companyName: '费用报销管理系统',
  fiscalYearStartMonth: 1,
  reportNoPrefix: 'BX',
  maxAttachmentSize: 10 * 1024 * 1024,
  approvalTimeoutHours: 48,
  budgetWarningThreshold: 70,
  budgetCriticalThreshold: 90,
};

const budgetTransferRequests: BudgetTransferRequest[] = [
  {
    id: 'transfer-001',
    requestNo: 'YT202406001',
    transferType: 'category',
    fromDimensionType: 'category',
    fromDimensionId: 'cat-001',
    fromDimensionName: '差旅费',
    toDimensionType: 'category',
    toDimensionId: 'cat-003',
    toDimensionName: '招待费',
    fromAmount: 5000,
    toAmount: 5000,
    reason: 'Q2客户拜访活动增加，招待费预算不足，从差旅费结余调剂',
    expectedBenefit: '保障重要客户接待顺利进行，提升客户满意度',
    applicantId: 'user-002',
    applicantName: '李四',
    status: 'approved',
    currentApprovalNode: '已完成',
    approvals: [
      {
        id: 'app-001',
        approverId: 'user-002',
        approverName: '李四',
        nodeName: '调出部门经理审批',
        result: 'approved',
        opinion: '同意，本季度出差计划减少',
        createdAt: now.subtract(5, 'day').toISOString(),
      },
      {
        id: 'app-002',
        approverId: 'user-004',
        approverName: '赵六',
        nodeName: '财务审核',
        result: 'approved',
        opinion: '审核通过',
        createdAt: now.subtract(4, 'day').toISOString(),
      },
    ],
    auditLog: [
      { action: '创建申请', operatorId: 'user-002', operatorName: '李四', timestamp: now.subtract(6, 'day').toISOString() },
      { action: '提交审批', operatorId: 'user-002', operatorName: '李四', timestamp: now.subtract(6, 'day').toISOString() },
      { action: '审批通过', operatorId: 'user-002', operatorName: '李四', timestamp: now.subtract(5, 'day').toISOString(), detail: '调出部门经理审批通过' },
      { action: '审批通过', operatorId: 'user-004', operatorName: '赵六', timestamp: now.subtract(4, 'day').toISOString(), detail: '财务审核通过' },
      { action: '执行调剂', operatorId: 'system', operatorName: '系统', timestamp: now.subtract(4, 'day').toISOString(), detail: '预算调剂执行完成' },
    ],
    createdAt: now.subtract(6, 'day').toISOString(),
    updatedAt: now.subtract(4, 'day').toISOString(),
    submittedAt: now.subtract(6, 'day').toISOString(),
    executedAt: now.subtract(4, 'day').toISOString(),
  },
  {
    id: 'transfer-002',
    requestNo: 'YT202406002',
    transferType: 'department',
    fromDimensionType: 'department',
    fromDimensionId: 'dept-004',
    fromDimensionName: '人力资源部',
    toDimensionType: 'department',
    toDimensionId: 'dept-002',
    toDimensionName: '市场销售部',
    fromAmount: 15000,
    toAmount: 15000,
    reason: '市场部Q2市场推广活动预算超支，申请从HR培训预算结余调剂',
    expectedBenefit: '支持新品发布营销活动，预计带来20%销售增长',
    applicantId: 'user-003',
    applicantName: '王五',
    status: 'approving',
    currentApprovalNode: '调入部门经理审批',
    approvals: [
      {
        id: 'app-003',
        approverId: 'user-005',
        approverName: '钱七',
        nodeName: '调出部门经理审批',
        result: 'approved',
        opinion: '同意，本季度培训已完成',
        createdAt: now.subtract(2, 'day').toISOString(),
      },
    ],
    auditLog: [
      { action: '创建申请', operatorId: 'user-003', operatorName: '王五', timestamp: now.subtract(3, 'day').toISOString() },
      { action: '提交审批', operatorId: 'user-003', operatorName: '王五', timestamp: now.subtract(3, 'day').toISOString() },
      { action: '审批通过', operatorId: 'user-005', operatorName: '钱七', timestamp: now.subtract(2, 'day').toISOString(), detail: '调出部门经理审批通过' },
    ],
    createdAt: now.subtract(3, 'day').toISOString(),
    updatedAt: now.subtract(2, 'day').toISOString(),
    submittedAt: now.subtract(3, 'day').toISOString(),
  },
  {
    id: 'transfer-003',
    requestNo: 'YT202406003',
    transferType: 'quarter_advance',
    fromDimensionType: 'quarter',
    fromDimensionId: 'Q3',
    fromDimensionName: 'Q3',
    toDimensionType: 'quarter',
    toDimensionId: 'Q2',
    toDimensionName: 'Q2',
    fromAmount: 30000,
    toAmount: 30000,
    reason: 'Q2紧急项目启动，提前预借Q3部分预算',
    applicantId: 'user-002',
    applicantName: '李四',
    status: 'submitted',
    createdAt: now.subtract(1, 'day').toISOString(),
    updatedAt: now.subtract(1, 'day').toISOString(),
    submittedAt: now.subtract(1, 'day').toISOString(),
  },
];

const budgetVarianceAnalyses: BudgetVarianceAnalysis[] = [
  {
    id: 'va-001',
    dimensionType: 'department',
    dimensionId: 'dept-002',
    dimensionName: '市场销售部',
    analysisDate: now.format('YYYY-MM-DD'),
    totalBudget: 200000,
    usedAmount: 135000,
    remainingAmount: 65000,
    consumptionRate: 0.675,
    timeProgressRate: 0.5,
    varianceRate: 0.35,
    varianceSources: [
      { categoryId: 'cat-003', categoryName: '招待费', amount: 45000, percentage: 0.33 },
      { categoryId: 'cat-001', categoryName: '差旅费', amount: 38000, percentage: 0.28 },
    ],
    topSpenders: [
      { userId: 'user-008', userName: '吴九', amount: 28000 },
      { userId: 'user-003', userName: '王五', amount: 22000 },
    ],
    suggestions: [
      {
        type: 'balance',
        title: '预算调剂方案',
        description: '建议从人力资源部培训费结余调剂15000元补充招待费预算',
        expectedImpact: '保障Q2市场推广活动正常开展，预计获得50万订单',
        riskWarning: '需确保Q3人力培训预算不受严重影响',
        suggestedAction: {
          transferFrom: { dimensionType: 'department', dimensionId: 'dept-004', dimensionName: '人力资源部' },
          transferTo: { dimensionType: 'department', dimensionId: 'dept-002', dimensionName: '市场销售部' },
          amount: 15000,
        },
      },
      {
        type: 'cut',
        title: '削减开支方案',
        description: '建议减少非必要客户招待，采用线上会议代替线下拜访',
        expectedImpact: '预计可节省20000元招待费和差旅费',
        riskWarning: '可能影响重要客户关系，需甄别客户优先级',
      },
    ],
    isRead: false,
    generatedAt: now.subtract(1, 'hour').toISOString(),
  },
  {
    id: 'va-002',
    dimensionType: 'department',
    dimensionId: 'dept-001',
    dimensionName: '技术研发部',
    analysisDate: now.format('YYYY-MM-DD'),
    totalBudget: 100000,
    usedAmount: 42000,
    remainingAmount: 58000,
    consumptionRate: 0.42,
    timeProgressRate: 0.5,
    varianceRate: -0.16,
    suggestions: [
      {
        type: 'expand',
        title: '加大投入方案',
        description: '当前预算使用较慢，建议增加技术培训投入提升团队能力',
        expectedImpact: '预计提升团队开发效率20%',
      },
    ],
    isRead: true,
    generatedAt: now.subtract(2, 'hour').toISOString(),
  },
  {
    id: 'va-003',
    dimensionType: 'category',
    dimensionId: 'cat-003',
    dimensionName: '招待费',
    analysisDate: now.format('YYYY-MM-DD'),
    totalBudget: 80000,
    usedAmount: 72000,
    remainingAmount: 8000,
    consumptionRate: 0.9,
    timeProgressRate: 0.5,
    expectedOverrunDate: now.add(15, 'day').format('YYYY-MM-DD'),
    varianceRate: 0.8,
    isRead: false,
    generatedAt: now.subtract(30, 'minute').toISOString(),
  },
];

const budgetDrafts: BudgetDraft[] = [
  {
    id: 'draft-001',
    draftNo: 'YA' + (now.year() + 1) + '001',
    year: now.year() + 1,
    generationMethod: 'auto',
    businessGrowthRate: 15,
    strategicCoefficients: { 'dept-002': 1.3, 'dept-001': 1.1 },
    newProjects: [
      { name: '新产品线研发', departmentId: 'dept-001', categoryId: 'cat-006', estimatedAmount: 50000, description: 'AI技术研发项目' },
      { name: '海外市场拓展', departmentId: 'dept-002', categoryId: 'cat-001', estimatedAmount: 80000, description: '东南亚市场开拓' },
    ],
    draftData: [
      {
        departmentId: 'dept-001',
        departmentName: '技术研发部',
        categoryId: 'cat-001',
        categoryName: '差旅费',
        historicalAvg: 25000,
        trendLine: 28000,
        suggestedBudget: 30800,
        adjustMin: 28000,
        adjustMax: 35000,
        finalBudget: 30800,
        q1Amount: 7000, q2Amount: 7700, q3Amount: 8000, q4Amount: 8100,
      },
      {
        departmentId: 'dept-001',
        departmentName: '技术研发部',
        categoryId: 'cat-006',
        categoryName: '培训费',
        historicalAvg: 15000,
        trendLine: 18000,
        suggestedBudget: 73000,
        adjustMin: 65000,
        adjustMax: 80000,
        finalBudget: 73000,
        q1Amount: 18000, q2Amount: 18250, q3Amount: 18250, q4Amount: 18500,
      },
      {
        departmentId: 'dept-002',
        departmentName: '市场销售部',
        categoryId: 'cat-001',
        categoryName: '差旅费',
        historicalAvg: 35000,
        trendLine: 40000,
        suggestedBudget: 140400,
        adjustMin: 126000,
        adjustMax: 155000,
        finalBudget: 140400,
        q1Amount: 32000, q2Amount: 35100, q3Amount: 36500, q4Amount: 36800,
      },
      {
        departmentId: 'dept-002',
        departmentName: '市场销售部',
        categoryId: 'cat-003',
        categoryName: '招待费',
        historicalAvg: 30000,
        trendLine: 35000,
        suggestedBudget: 52650,
        adjustMin: 47000,
        adjustMax: 58000,
        finalBudget: 52650,
        q1Amount: 12000, q2Amount: 13150, q3Amount: 13750, q4Amount: 13750,
      },
    ],
    approvalStatus: 'draft',
    createdById: 'user-006',
    createdByName: '孙八',
    createdAt: now.subtract(3, 'day').toISOString(),
    updatedAt: now.subtract(1, 'day').toISOString(),
  },
];

export const seedDatabase = async (): Promise<void> => {
  const count = await db.users.count();
  if (count > 0) {
    return;
  }

  await db.transaction('rw', [
    db.users,
    db.departments,
    db.projects,
    db.expenseCategories,
    db.expenseReports,
    db.expenseItems,
    db.approvalRecords,
    db.budgets,
    db.notifications,
    db.approvalRules,
    db.systemConfig,
    db.budgetTransferRequests,
    db.budgetVarianceAnalyses,
    db.budgetDrafts,
    db.budgetConsumptionDetails,
  ], async () => {
    await db.departments.bulkPut(departments);
    await db.projects.bulkPut(projects);
    await db.users.bulkPut(users);
    await db.expenseCategories.bulkPut(expenseCategories);
    await db.expenseReports.bulkPut(expenseReports);
    await db.expenseItems.bulkPut(expenseItems);
    await db.approvalRecords.bulkPut(approvalRecords);
    await db.budgets.bulkPut(budgets);
    await db.notifications.bulkPut(notifications);
    await db.approvalRules.bulkPut(approvalRules);
    await db.systemConfig.put(systemConfig);
    await db.budgetTransferRequests.bulkPut(budgetTransferRequests);
    await db.budgetVarianceAnalyses.bulkPut(budgetVarianceAnalyses);
    await db.budgetDrafts.bulkPut(budgetDrafts);
  });
};

export default seedDatabase;
