## 1. 架构设计

```mermaid
graph TD
    A["用户浏览器"] --> B["React 18 + TypeScript"]
    B --> C["Ant Design 组件库"]
    B --> D["Redux Toolkit 状态管理"]
    D --> E["认证状态"]
    D --> F["应用状态"]
    D --> G["数据缓存"]
    B --> H["React Router 路由"]
    H --> I["路由守卫/权限控制"]
    B --> J["数据访问层"]
    J --> K["Dexie.js (IndexedDB 封装)"]
    K --> L["本地数据库"]
    J --> M["API 适配层"]
    M --> N["REST API (生产环境)"]
    B --> O["ECharts 图表"]
    B --> P["Day.js 日期处理"]
    B --> Q["Lucide React 图标"]
```

## 2. 技术描述

### 2.1 前端技术栈

- **框架**: React@18 + TypeScript@5
- **构建工具**: Vite@5
- **UI 组件库**: Ant Design@5
- **状态管理**: Redux Toolkit@2 + React Redux@9
- **路由**: React Router@6
- **图表**: ECharts@5 + echarts-for-react@3
- **数据层**: Dexie.js@4 (IndexedDB 封装)
- **日期处理**: Day.js@1
- **图标**: Lucide React@0
- **表单验证**: Ant Design 内置 + 自定义校验器
- **样式方案**: CSS Modules + Ant Design 主题定制 + Tailwind CSS@3
- **代码规范**: ESLint@8 + Prettier@3 + TypeScript 严格模式

### 2.2 初始化方式

使用 Vite 官方脚手架初始化 React + TypeScript 项目：
```bash
npm create vite@latest expense-management -- --template react-ts
```

### 2.3 数据存储方案

- **演示版**: IndexedDB (通过 Dexie.js 封装)，预置完整的 Mock 数据，支持离线运行
- **生产环境**: REST API，通过 API 适配层无缝切换

### 2.4 目录结构

```
src/
├── assets/              # 静态资源
├── components/          # 公共组件
│   ├── Layout/         # 布局组件
│   ├── Common/         # 通用组件（表格、表单等）
│   └── Business/       # 业务组件
├── pages/               # 页面组件
│   ├── Login/
│   ├── Dashboard/
│   ├── Expense/
│   ├── Approval/
│   ├── Budget/
│   ├── Statistics/
│   └── Settings/
├── store/               # Redux 状态管理
│   ├── slices/         # 状态切片
│   └── index.ts        # Store 配置
├── db/                  # 数据库层
│   ├── index.ts        # Dexie 实例
│   ├── schema.ts       # 数据库 schema
│   ├── seed.ts         # 初始化数据
│   └── operations.ts   # 数据库操作封装
├── hooks/               # 自定义 Hooks
├── utils/               # 工具函数
│   ├── auth.ts         # 权限控制
│   ├── date.ts         # 日期处理
│   ├── format.ts       # 格式化
│   └── constants.ts    # 常量定义
├── types/               # TypeScript 类型定义
├── router/              # 路由配置
├── styles/              # 全局样式
└── main.tsx             # 应用入口
```

## 3. 路由定义

| 路由路径 | 页面名称 | 访问权限 |
|---------|---------|----------|
| `/login` | 登录页 | 公开 |
| `/dashboard` | 仪表盘 | 所有登录用户 |
| `/expense/apply` | 报销申请 | 普通员工、部门经理、财务、管理员、高管 |
| `/expense/my` | 我的报销 | 所有登录用户 |
| `/approval` | 审批中心 | 部门经理、财务、管理员、高管 |
| `/budget` | 预算管理 | 部门经理、财务、管理员 |
| `/statistics` | 费用统计 | 财务、管理员、高管 |
| `/settings` | 系统设置 | 管理员 |
| `/settings/categories` | 费用类别管理 | 管理员 |
| `/settings/approval-rules` | 审批规则配置 | 管理员 |
| `/settings/departments` | 部门管理 | 管理员 |
| `/settings/users` | 用户管理 | 管理员 |
| `/settings/basic` | 基础配置 | 管理员 |
| `*` | 404 页面 | 公开 |

## 4. 数据模型

### 4.1 实体关系图

```mermaid
erDiagram
    DEPARTMENT ||--o{ USER : "1:N"
    DEPARTMENT ||--o{ BUDGET : "1:N"
    USER ||--o{ EXPENSE_REPORT : "1:N"
    EXPENSE_REPORT ||--o{ EXPENSE_ITEM : "1:N"
    EXPENSE_REPORT ||--o{ APPROVAL_RECORD : "1:N"
    EXPENSE_REPORT ||--o{ ATTACHMENT : "1:N"
    BUDGET ||--o{ BUDGET_ADJUSTMENT : "1:N"
    EXPENSE_CATEGORY ||--o{ EXPENSE_REPORT : "1:N"
    EXPENSE_CATEGORY ||--o{ EXPENSE_ITEM : "1:N"
```

### 4.2 类型定义

```typescript
// 角色类型
type UserRole = 'employee' | 'manager' | 'finance' | 'admin' | 'executive';

// 报销单状态
type ExpenseStatus = 'draft' | 'submitted' | 'department_approval' | 'finance_review' | 'approved' | 'rejected' | 'paid';

// 审批结果
type ApprovalResult = 'approved' | 'rejected' | 'transferred';

// 用户
interface User {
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

// 部门
interface Department {
  id: string;
  name: string;
  managerId?: string;
  parentId?: string;
  budgetAccount: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

// 费用类别
interface ExpenseCategory {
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

// 报销单
interface ExpenseReport {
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
}

// 费用明细
interface ExpenseItem {
  id: string;
  reportId: string;
  categoryId: string;
  amount: number;
  remark?: string;
  createdAt: string;
}

// 审批记录
interface ApprovalRecord {
  id: string;
  reportId: string;
  approverId: string;
  nodeName: string;
  result: ApprovalResult;
  opinion?: string;
  transferredToId?: string;
  createdAt: string;
}

// 附件
interface Attachment {
  id: string;
  reportId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
  uploadedAt: string;
}

// 预算
interface Budget {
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

// 预算调整记录
interface BudgetAdjustment {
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

// 通知
interface Notification {
  id: string;
  userId: string;
  type: 'approval' | 'status_change' | 'budget_warning' | 'system';
  title: string;
  content: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

// 审批规则
interface ApprovalRule {
  id: string;
  departmentId?: string;
  categoryId?: string;
  minAmount: number;
  maxAmount: number;
  approvalChain: { role: UserRole; order: number }[];
  createdAt: string;
  updatedAt: string;
}

// 系统配置
interface SystemConfig {
  companyName: string;
  logo?: string;
  fiscalYearStartMonth: number;
  reportNoPrefix: string;
  maxAttachmentSize: number;
  approvalTimeoutHours: number;
  budgetWarningThreshold: number;
  budgetCriticalThreshold: number;
}
```

### 4.3 IndexedDB Schema (Dexie.js)

```typescript
// db/schema.ts
import Dexie from 'dexie';

export interface AppDB extends Dexie {
  users: Dexie.Table<User, string>;
  departments: Dexie.Table<Department, string>;
  expenseCategories: Dexie.Table<ExpenseCategory, string>;
  expenseReports: Dexie.Table<ExpenseReport, string>;
  expenseItems: Dexie.Table<ExpenseItem, string>;
  approvalRecords: Dexie.Table<ApprovalRecord, string>;
  attachments: Dexie.Table<Attachment, string>;
  budgets: Dexie.Table<Budget, string>;
  budgetAdjustments: Dexie.Table<BudgetAdjustment, string>;
  notifications: Dexie.Table<Notification, string>;
  approvalRules: Dexie.Table<ApprovalRule, string>;
  systemConfig: Dexie.Table<SystemConfig, string>;
}
```

## 5. 状态管理架构 (Redux Toolkit)

```mermaid
graph TD
    A["Store"] --> B["authSlice"]
    B --> B1["当前用户"]
    B --> B2["登录状态"]
    B --> B3["权限信息"]
    A --> C["appSlice"]
    C --> C1["侧边栏折叠状态"]
    C --> C2["主题设置"]
    C --> C3["通知列表"]
    C --> C4["未读通知数"]
    A --> D["expenseSlice"]
    D --> D1["报销单列表"]
    D --> D2["当前报销单详情"]
    D --> D3["筛选条件"]
    D --> D4["分页信息"]
    A --> E["budgetSlice"]
    E --> E1["预算列表"]
    E --> E2["预算调整记录"]
    E --> E3["预算消耗明细"]
    A --> F["statisticsSlice"]
    F --> F1["概览数据"]
    F --> F2["图表数据"]
    A --> G["approvalSlice"]
    G --> G1["待审批列表"]
    G --> G2["已审批列表"]
```

## 6. 核心模块设计

### 6.1 权限控制模块

- **路由守卫**: 通过 React Router 的 loader 函数检查用户权限
- **组件级权限**: 自定义 `usePermission` Hook 和 `PermissionGuard` 组件
- **数据隔离**: 查询时自动根据用户角色和部门过滤数据

### 6.2 审批流程引擎

- **规则匹配**: 根据报销金额、部门、类别匹配审批链
- **节点流转**: 自动推进到下一审批节点
- **超时处理**: 定时任务检查超时报销单并发送通知

### 6.3 预算管理模块

- **预算预扣减**: 部门经理审批通过后预占预算
- **预算正式扣减**: 财务打款完成后正式扣减
- **预算释放**: 驳回时自动释放预扣减的预算
- **实时预警**: 预算使用率超过阈值时自动触发通知

### 6.4 通知模块

- **站内通知**: 实时更新通知列表和未读数量
- **通知中心**: 支持标记已读、全部已读、删除等操作

## 7. 性能优化策略

1. **虚拟滚动**: 大数据量列表使用 `@tanstack/react-virtual`
2. **懒加载**: 路由级代码分割，组件按需加载
3. **数据缓存**: Redux 缓存查询结果，避免重复请求
4. **防抖节流**: 搜索、筛选操作使用防抖
5. **Memo 优化**: 使用 React.memo、useMemo、useCallback 优化渲染
6. **IndexedDB 索引**: 为常用查询字段建立数据库索引
