import dayjs from 'dayjs';
import { db } from './index';
import type {
  User,
  Department,
  ExpenseCategory,
  ExpenseReport,
  ExpenseItem,
  ApprovalRecord,
  Budget,
  Notification,
  SystemConfig,
  ApprovalRule,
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

export const seedDatabase = async (): Promise<void> => {
  const count = await db.users.count();
  if (count > 0) {
    return;
  }

  await db.transaction('rw', [
    db.users,
    db.departments,
    db.expenseCategories,
    db.expenseReports,
    db.expenseItems,
    db.approvalRecords,
    db.budgets,
    db.notifications,
    db.approvalRules,
    db.systemConfig,
  ], async () => {
    await db.departments.bulkAdd(departments);
    await db.users.bulkAdd(users);
    await db.expenseCategories.bulkAdd(expenseCategories);
    await db.expenseReports.bulkAdd(expenseReports);
    await db.expenseItems.bulkAdd(expenseItems);
    await db.approvalRecords.bulkAdd(approvalRecords);
    await db.budgets.bulkAdd(budgets);
    await db.notifications.bulkAdd(notifications);
    await db.approvalRules.bulkAdd(approvalRules);
    await db.systemConfig.add(systemConfig);
  });
};

export default seedDatabase;
