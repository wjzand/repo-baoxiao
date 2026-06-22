import { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  InputNumber,
  Select,
  message,
  Space,
  Card,
  Tag,
  Popconfirm,
  Row,
  Col,
  Empty,
  Tooltip,
  Badge,
  Divider,
  List,
  Tabs,
  Radio,
  Switch,
  Alert,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  Plus,
  Edit3,
  Trash2,
  GitBranch,
  CheckSquare,
  RefreshCw,
  DollarSign,
  Users,
  ArrowRight,
  AlertTriangle,
  Repeat,
  Sparkles,
  UserCheck,
  Lock,
  FileText,
} from 'lucide-react';
import {
  getApprovalRules,
  createApprovalRule,
  updateApprovalRule,
  deleteApprovalRule,
  getDepartments,
  getExpenseCategories,
} from '../../db/operations';
import { formatDateTime } from '../../utils/date';
import { USER_ROLE_LABELS, BUDGET_TRANSFER_TYPE_LABELS, BUDGET_DIMENSION_TYPE_LABELS } from '../../utils/constants';
import type { ApprovalRule, UserRole, Department, ExpenseCategory, BudgetTransferType } from '../../types';

const { Option } = Select;
type TabKey = 'expense' | 'budget';

interface ApprovalFormValues {
  departmentId?: string;
  categoryId?: string;
  minAmount: number;
  maxAmount: number;
  approvalChain: { role: UserRole; order: number }[];
}

type ApprovalMode = 'sequential' | 'countersign' | 'anysign';

interface BudgetApprovalRule {
  id: string;
  transferType: BudgetTransferType | 'all';
  minAmount: number;
  maxAmount: number;
  approvalMode: ApprovalMode;
  approvalChain: { role: UserRole; order: number; optional?: boolean }[];
  requireFromPartyApproval: boolean;
  requireToPartyApproval: boolean;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

interface BudgetApprovalFormValues {
  transferType: BudgetTransferType | 'all';
  minAmount: number;
  maxAmount: number;
  approvalMode: ApprovalMode;
  requireFromPartyApproval: boolean;
  requireToPartyApproval: boolean;
  enabled: boolean;
}

const DEFAULT_BUDGET_RULES: BudgetApprovalRule[] = [
  {
    id: 'bar_001',
    transferType: 'department',
    minAmount: 0,
    maxAmount: 5000,
    approvalMode: 'sequential',
    approvalChain: [
      { role: 'finance', order: 1 },
    ],
    requireFromPartyApproval: true,
    requireToPartyApproval: true,
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bar_002',
    transferType: 'department',
    minAmount: 5000,
    maxAmount: 0,
    approvalMode: 'sequential',
    approvalChain: [
      { role: 'manager', order: 1 },
      { role: 'finance', order: 2 },
      { role: 'executive', order: 3 },
    ],
    requireFromPartyApproval: true,
    requireToPartyApproval: true,
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bar_003',
    transferType: 'category',
    minAmount: 0,
    maxAmount: 0,
    approvalMode: 'countersign',
    approvalChain: [
      { role: 'finance', order: 1 },
    ],
    requireFromPartyApproval: false,
    requireToPartyApproval: false,
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bar_004',
    transferType: 'quarter_advance',
    minAmount: 0,
    maxAmount: 0,
    approvalMode: 'sequential',
    approvalChain: [
      { role: 'manager', order: 1 },
      { role: 'finance', order: 2 },
    ],
    requireFromPartyApproval: false,
    requireToPartyApproval: false,
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const ApprovalRules: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('expense');
  const [rules, setRules] = useState<ApprovalRule[]>([]);
  const [budgetRules, setBudgetRules] = useState<BudgetApprovalRule[]>(DEFAULT_BUDGET_RULES);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [editingRule, setEditingRule] = useState<ApprovalRule | null>(null);
  const [editingBudgetRule, setEditingBudgetRule] = useState<BudgetApprovalRule | null>(null);
  const [form] = Form.useForm<ApprovalFormValues>();
  const [budgetForm] = Form.useForm<BudgetApprovalFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [chainRoles, setChainRoles] = useState<UserRole[]>(['manager', 'finance']);
  const [budgetChainRoles, setBudgetChainRoles] = useState<UserRole[]>(['finance']);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rulesData, deptsData, catsData] = await Promise.all([
        getApprovalRules(),
        getDepartments(),
        getExpenseCategories(),
      ]);
      setRules(rulesData);
      setDepartments(deptsData);
      setCategories(catsData.filter(c => c.status === 'active'));
    } catch (error) {
      console.error('Failed to load data:', error);
      message.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAdd = () => {
    setEditingRule(null);
    form.resetFields();
    form.setFieldsValue({
      minAmount: 0,
      maxAmount: 500,
    });
    setChainRoles(['manager', 'finance']);
    setModalVisible(true);
  };

  const handleEdit = (record: ApprovalRule) => {
    setEditingRule(record);
    form.setFieldsValue({
      departmentId: record.departmentId,
      categoryId: record.categoryId,
      minAmount: record.minAmount,
      maxAmount: record.maxAmount,
    });
    const sortedChain = [...record.approvalChain].sort((a, b) => a.order - b.order);
    setChainRoles(sortedChain.map(item => item.role));
    setModalVisible(true);
  };

  const handleAddRole = () => {
    setChainRoles([...chainRoles, 'manager']);
  };

  const handleRemoveRole = (index: number) => {
    const newRoles = chainRoles.filter((_, i) => i !== index);
    setChainRoles(newRoles);
  };

  const handleRoleChange = (index: number, value: UserRole) => {
    const newRoles = [...chainRoles];
    newRoles[index] = value;
    setChainRoles(newRoles);
  };

  const handleMoveRole = (index: number, direction: 'up' | 'down') => {
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === chainRoles.length - 1)) {
      return;
    }
    const newRoles = [...chainRoles];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [newRoles[index], newRoles[targetIndex]] = [newRoles[targetIndex], newRoles[index]];
    setChainRoles(newRoles);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      
      if (chainRoles.length === 0) {
        message.error('请至少添加一个审批节点');
        return;
      }

      setSubmitting(true);

      const approvalChain = chainRoles.map((role, index) => ({
        role,
        order: index + 1,
      }));

      if (editingRule) {
        await updateApprovalRule(editingRule.id, {
          ...values,
          approvalChain,
        });
        message.success('修改成功');
      } else {
        await createApprovalRule({
          ...values,
          approvalChain,
        });
        message.success('添加成功');
      }

      setModalVisible(false);
      loadData();
    } catch (error) {
      console.error('Submit error:', error);
      if ((error as { errorFields?: unknown[] }).errorFields) {
        return;
      }
      message.error('操作失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteApprovalRule(id);
      message.success('删除成功');
      loadData();
    } catch (error) {
      console.error('Delete error:', error);
      message.error('删除失败');
    }
  };

  // ============ 预算调整审批规则处理函数 ============
  const handleAddBudgetRule = () => {
    setEditingBudgetRule(null);
    budgetForm.resetFields();
    budgetForm.setFieldsValue({
      transferType: 'all',
      minAmount: 0,
      maxAmount: 0,
      approvalMode: 'sequential',
      requireFromPartyApproval: false,
      requireToPartyApproval: false,
      enabled: true,
    });
    setBudgetChainRoles(['finance']);
    setBudgetModalVisible(true);
  };

  const handleEditBudgetRule = (record: BudgetApprovalRule) => {
    setEditingBudgetRule(record);
    budgetForm.setFieldsValue({
      transferType: record.transferType,
      minAmount: record.minAmount,
      maxAmount: record.maxAmount,
      approvalMode: record.approvalMode,
      requireFromPartyApproval: record.requireFromPartyApproval,
      requireToPartyApproval: record.requireToPartyApproval,
      enabled: record.enabled,
    });
    const sortedChain = [...record.approvalChain].sort((a, b) => a.order - b.order);
    setBudgetChainRoles(sortedChain.map(item => item.role));
    setBudgetModalVisible(true);
  };

  const handleAddBudgetRole = () => {
    setBudgetChainRoles([...budgetChainRoles, 'finance']);
  };

  const handleRemoveBudgetRole = (index: number) => {
    setBudgetChainRoles(budgetChainRoles.filter((_, i) => i !== index));
  };

  const handleBudgetRoleChange = (index: number, value: UserRole) => {
    const newRoles = [...budgetChainRoles];
    newRoles[index] = value;
    setBudgetChainRoles(newRoles);
  };

  const handleMoveBudgetRole = (index: number, direction: 'up' | 'down') => {
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === budgetChainRoles.length - 1)) {
      return;
    }
    const newRoles = [...budgetChainRoles];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [newRoles[index], newRoles[targetIndex]] = [newRoles[targetIndex], newRoles[index]];
    setBudgetChainRoles(newRoles);
  };

  const handleSubmitBudgetRule = async () => {
    try {
      const values = await budgetForm.validateFields();
      if (budgetChainRoles.length === 0) {
        message.error('请至少添加一个审批节点');
        return;
      }
      setSubmitting(true);
      const approvalChain = budgetChainRoles.map((role, index) => ({
        role,
        order: index + 1,
      }));

      if (editingBudgetRule) {
        const updated = budgetRules.map(r =>
          r.id === editingBudgetRule.id
            ? { ...r, ...values, approvalChain, updatedAt: new Date().toISOString() }
            : r
        );
        setBudgetRules(updated);
        message.success('修改成功');
      } else {
        const newRule: BudgetApprovalRule = {
          id: `bar_${Date.now()}`,
          ...values,
          approvalChain,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setBudgetRules([...budgetRules, newRule]);
        message.success('添加成功');
      }
      setBudgetModalVisible(false);
    } catch (error) {
      console.error('Budget rule submit error:', error);
      if ((error as { errorFields?: unknown[] }).errorFields) {
        return;
      }
      message.error('操作失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBudgetRule = (id: string) => {
    setBudgetRules(budgetRules.filter(r => r.id !== id));
    message.success('删除成功');
  };

  const handleToggleBudgetRule = (rule: BudgetApprovalRule, checked: boolean) => {
    setBudgetRules(
      budgetRules.map(r =>
        r.id === rule.id ? { ...r, enabled: checked, updatedAt: new Date().toISOString() } : r
      )
    );
    message.success(checked ? '已启用规则' : '已禁用规则');
  };

  const renderApprovalChain = (chain: ApprovalRule['approvalChain']) => {
    const sorted = [...chain].sort((a, b) => a.order - b.order);
    return (
      <div className="flex items-center gap-1 flex-wrap">
        {sorted.map((item, index) => (
          <div key={index} className="flex items-center gap-1">
            <Tag color="blue" className="m-0">
              {USER_ROLE_LABELS[item.role]}
            </Tag>
            {index < sorted.length - 1 && (
              <ArrowRight className="w-3 h-3 text-gray-400" />
            )}
          </div>
        ))}
      </div>
    );
  };

  const columns: ColumnsType<ApprovalRule> = [
    {
      title: '规则名称',
      dataIndex: 'id',
      key: 'name',
      width: 120,
      render: (_, record) => {
        const hasDept = record.departmentId;
        const hasCat = record.categoryId;
        if (hasDept || hasCat) {
          return <Tag color="purple">特殊规则</Tag>;
        }
        return <Tag color="blue">通用规则</Tag>;
      },
    },
    {
      title: '适用部门',
      dataIndex: 'departmentId',
      key: 'departmentId',
      width: 150,
      render: (deptId) => {
        const dept = departments.find(d => d.id === deptId);
        return dept ? dept.name : <span className="text-gray-400">全部部门</span>;
      },
    },
    {
      title: '费用类别',
      dataIndex: 'categoryId',
      key: 'categoryId',
      width: 150,
      render: (catId) => {
        const cat = categories.find(c => c.id === catId);
        return cat ? cat.name : <span className="text-gray-400">全部类别</span>;
      },
    },
    {
      title: '金额范围 (元)',
      key: 'amount',
      width: 180,
      render: (_, record) => (
        <div className="flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-green-500" />
          <span className="font-mono">
            {record.minAmount === 0 ? '0' : record.minAmount} - {record.maxAmount === 0 ? '∞' : record.maxAmount}
          </span>
        </div>
      ),
    },
    {
      title: '审批流程',
      dataIndex: 'approvalChain',
      key: 'approvalChain',
      width: 300,
      render: (chain) => renderApprovalChain(chain),
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (text) => formatDateTime(text),
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      fixed: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Tooltip title="编辑">
            <Button
              type="text"
              size="small"
              icon={<Edit3 className="w-4 h-4" />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Popconfirm
            title="确定删除该规则？"
            description="删除后该规则将不再生效"
            onConfirm={() => handleDelete(record.id)}
            okText="确认删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
          >
            <Button
              type="text"
              size="small"
              danger
              icon={<Trash2 className="w-4 h-4" />}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const availableRoles: { value: UserRole; label: string }[] = [
    { value: 'manager', label: '部门经理' },
    { value: 'executive', label: '高级管理者' },
    { value: 'finance', label: '财务人员' },
    { value: 'admin', label: '系统管理员' },
  ];

  const APPROVAL_MODE_LABELS: Record<ApprovalMode, string> = {
    sequential: '逐级审批',
    countersign: '会签审批',
    anysign: '或签审批',
  };

  const APPROVAL_MODE_COLORS: Record<ApprovalMode, string> = {
    sequential: 'blue',
    countersign: 'purple',
    anysign: 'cyan',
  };

  const renderBudgetApprovalChain = (
    chain: BudgetApprovalRule['approvalChain'],
    mode: ApprovalMode,
    fromReq: boolean,
    toReq: boolean
  ) => {
    const sorted = [...chain].sort((a, b) => a.order - b.order);
    const connectors: React.ReactNode[] = [];
    if (fromReq) connectors.push(<Tag key="from" color="green">调出方</Tag>, <ArrowRight key="fa" className="w-3 h-3 text-gray-400 mx-0.5" />);
    sorted.forEach((item, index) => {
      connectors.push(
        <Tag key={`r-${index}`} color={APPROVAL_MODE_COLORS[mode]} className="m-0">
          {USER_ROLE_LABELS[item.role]}
        </Tag>
      );
      if (index < sorted.length - 1) {
        connectors.push(<ArrowRight key={`a-${index}`} className={`w-3 h-3 ${mode === 'sequential' ? 'text-gray-400' : 'text-purple-400'} mx-0.5`} />);
      }
    });
    if (toReq) connectors.push(<ArrowRight key="ta" className="w-3 h-3 text-gray-400 mx-0.5" />, <Tag key="to" color="orange">调入方</Tag>);
    return <div className="flex items-center flex-wrap gap-1">{connectors}</div>;
  };

  const budgetColumns: ColumnsType<BudgetApprovalRule> = [
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 80,
      fixed: 'left',
      render: (enabled, record) => (
        <Badge status={enabled ? 'success' : 'default'} text={<Switch size="small" checked={enabled} onChange={(c) => handleToggleBudgetRule(record, c)} />} />
      ),
    },
    {
      title: '调剂类型',
      dataIndex: 'transferType',
      key: 'transferType',
      width: 130,
      render: (type) => {
        if (type === 'all') return <Tag color="geekblue">全部类型</Tag>;
        return <Tag color="magenta">{BUDGET_TRANSFER_TYPE_LABELS[type]}</Tag>;
      },
    },
    {
      title: '金额范围 (元)',
      key: 'amount',
      width: 180,
      render: (_, record) => (
        <div className="flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-green-500" />
          <span className="font-mono">
            {record.minAmount === 0 ? '0' : record.minAmount} - {record.maxAmount === 0 ? '∞' : record.maxAmount}
          </span>
        </div>
      ),
    },
    {
      title: '审批模式',
      dataIndex: 'approvalMode',
      key: 'approvalMode',
      width: 100,
      render: (mode: ApprovalMode) => (
        <Tag color={APPROVAL_MODE_COLORS[mode]}>
          {APPROVAL_MODE_LABELS[mode]}
        </Tag>
      ),
    },
    {
      title: '审批流程',
      key: 'chain',
      width: 400,
      render: (_, record) =>
        renderBudgetApprovalChain(
          record.approvalChain,
          record.approvalMode,
          record.requireFromPartyApproval,
          record.requireToPartyApproval
        ),
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (text) => formatDateTime(text),
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      fixed: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Tooltip title="编辑">
            <Button
              type="text"
              size="small"
              icon={<Edit3 className="w-4 h-4" />}
              onClick={() => handleEditBudgetRule(record)}
            />
          </Tooltip>
          <Popconfirm
            title="确定删除该规则？"
            description="删除后该规则将不再生效"
            onConfirm={() => handleDeleteBudgetRule(record.id)}
            okText="确认删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
          >
            <Button
              type="text"
              size="small"
              danger
              icon={<Trash2 className="w-4 h-4" />}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <GitBranch className="w-5 h-5 text-blue-600" />
        <h2 className="text-lg font-semibold text-gray-800">审批规则配置</h2>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as TabKey)}
        items={[
          {
            key: 'expense',
            label: (
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                报销审批规则
              </span>
            ),
            children: (
              <Card className="card">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <CheckSquare className="w-5 h-5 text-gray-500" />
                      <span className="font-medium text-gray-700">审批规则列表</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <AlertTriangle className="w-4 h-4 text-orange-500" />
                      <span>金额范围重叠时，特殊规则优先于通用规则</span>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Button icon={<RefreshCw className="w-4 h-4" />} onClick={loadData}>
                      刷新
                    </Button>
                    <Button
                      type="primary"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={handleAdd}
                      className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
                    >
                      新增规则
                    </Button>
                  </div>
                </div>

                <Table
                  columns={columns}
                  dataSource={rules}
                  rowKey="id"
                  loading={loading}
                  scroll={{ x: 1000 }}
                  pagination={{
                    showSizeChanger: true,
                    showQuickJumper: true,
                    showTotal: (total) => `共 ${total} 条规则`,
                    pageSizeOptions: ['10', '20', '50'],
                  }}
                  locale={{
                    emptyText: (
                      <Empty
                        description="暂无审批规则"
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                      />
                    ),
                  }}
                />
              </Card>
            ),
          },
          {
            key: 'budget',
            label: (
              <span className="flex items-center gap-2">
                <Repeat className="w-4 h-4" />
                预算调整审批规则
              </span>
            ),
            children: (
              <Card className="card">
                <div className="mb-4">
                  <Alert
                    message="预算调剂审批流程可根据类型和金额灵活配置"
                    description="支持会签、或签、逐级审批三种模式，可配置调出/调入方负责人审批要求"
                    type="info"
                    showIcon
                    className="mb-4"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-purple-500" />
                      <span className="font-medium text-gray-700">预算调剂审批规则列表</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <UserCheck className="w-4 h-4 text-blue-500" />
                      <span>共 {budgetRules.length} 条规则，{budgetRules.filter(r => r.enabled).length} 条生效中</span>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Button icon={<RefreshCw className="w-4 h-4" />} onClick={() => setBudgetRules([...budgetRules])}>
                      刷新
                    </Button>
                    <Button
                      type="primary"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={handleAddBudgetRule}
                      className="bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800"
                    >
                      新增规则
                    </Button>
                  </div>
                </div>

                <Table
                  columns={budgetColumns}
                  dataSource={budgetRules}
                  rowKey="id"
                  loading={loading}
                  scroll={{ x: 1200 }}
                  pagination={{
                    showSizeChanger: true,
                    showQuickJumper: true,
                    showTotal: (total) => `共 ${total} 条规则`,
                    pageSizeOptions: ['10', '20', '50'],
                  }}
                  locale={{
                    emptyText: (
                      <Empty
                        description="暂无预算调整审批规则"
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                      />
                    ),
                  }}
                />
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title={
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-blue-600" />
            <span>{editingRule ? '编辑审批规则' : '新增审批规则'}</span>
          </div>
        }
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        okText={editingRule ? '保存修改' : '确认添加'}
        cancelText="取消"
        confirmLoading={submitting}
        width={600}
      >
        <Form form={form} layout="vertical" className="mt-4">
          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="minAmount"
                label="最小金额 (元)"
                rules={[
                  { required: true, message: '请输入最小金额' },
                  { type: 'number', min: 0, message: '金额不能为负数' },
                ]}
              >
                <InputNumber
                  size="large"
                  min={0}
                  style={{ width: '100%' }}
                  placeholder="0"
                  addonBefore="¥"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="maxAmount"
                label="最大金额 (元)"
                rules={[
                  { required: true, message: '请输入最大金额' },
                  { type: 'number', min: 0, message: '金额不能为负数' },
                ]}
                extra="0 表示无上限"
              >
                <InputNumber
                  size="large"
                  min={0}
                  style={{ width: '100%' }}
                  placeholder="0"
                  addonBefore="¥"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="departmentId"
                label="适用部门"
                extra="不选则适用于所有部门"
              >
                <Select
                  size="large"
                  allowClear
                  placeholder="请选择部门"
                  showSearch
                  optionFilterProp="children"
                >
                  {departments.map((dept) => (
                    <Option key={dept.id} value={dept.id}>
                      {dept.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="categoryId"
                label="费用类别"
                extra="不选则适用于所有类别"
              >
                <Select
                  size="large"
                  allowClear
                  placeholder="请选择费用类别"
                  showSearch
                  optionFilterProp="children"
                >
                  {categories.map((cat) => (
                    <Option key={cat.id} value={cat.id}>
                      {cat.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Divider />

          <div className="mb-4">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-medium text-gray-700">审批流程</label>
              <Button
                type="dashed"
                size="small"
                icon={<Plus className="w-3 h-3" />}
                onClick={handleAddRole}
                disabled={chainRoles.length >= 5}
              >
                添加审批节点
              </Button>
            </div>

            <div className="space-y-2">
              {chainRoles.map((role, index) => (
                <div key={index} className="flex items-center gap-2 bg-gray-50 p-2 rounded-lg">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs flex items-center justify-center font-medium">
                    {index + 1}
                  </span>
                  <Select
                    value={role}
                    onChange={(value) => handleRoleChange(index, value as UserRole)}
                    style={{ flex: 1 }}
                    size="small"
                  >
                    {availableRoles.map((r) => (
                      <Option key={r.value} value={r.value}>
                        {r.label}
                      </Option>
                    ))}
                  </Select>
                  <Space size={4}>
                    <Button
                      type="text"
                      size="small"
                      icon={<span>↑</span>}
                      onClick={() => handleMoveRole(index, 'up')}
                      disabled={index === 0}
                    />
                    <Button
                      type="text"
                      size="small"
                      icon={<span>↓</span>}
                      onClick={() => handleMoveRole(index, 'down')}
                      disabled={index === chainRoles.length - 1}
                    />
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<Trash2 className="w-3 h-3" />}
                      onClick={() => handleRemoveRole(index)}
                      disabled={chainRoles.length <= 1}
                    />
                  </Space>
                </div>
              ))}
            </div>

            {chainRoles.length === 0 && (
              <Empty
                description="请添加审批节点"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            )}
          </div>
        </Form>
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Repeat className="w-5 h-5 text-purple-600" />
            <span>{editingBudgetRule ? '编辑预算调剂审批规则' : '新增预算调剂审批规则'}</span>
          </div>
        }
        open={budgetModalVisible}
        onOk={handleSubmitBudgetRule}
        onCancel={() => setBudgetModalVisible(false)}
        okText={editingBudgetRule ? '保存修改' : '确认添加'}
        cancelText="取消"
        confirmLoading={submitting}
        width={640}
        destroyOnClose
      >
        <Form form={budgetForm} layout="vertical" className="mt-4">
          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="transferType"
                label="调剂类型"
                rules={[{ required: true, message: '请选择调剂类型' }]}
              >
                <Select size="large" placeholder="请选择调剂类型">
                  <Option value="all">全部类型</Option>
                  <Option value="department">{BUDGET_TRANSFER_TYPE_LABELS['department']}</Option>
                  <Option value="category">{BUDGET_TRANSFER_TYPE_LABELS['category']}</Option>
                  <Option value="quarter_advance">{BUDGET_TRANSFER_TYPE_LABELS['quarter_advance']}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="approvalMode"
                label="审批模式"
                rules={[{ required: true, message: '请选择审批模式' }]}
              >
                <Radio.Group size="large" className="flex">
                  <Radio.Button value="sequential">逐级审批</Radio.Button>
                  <Radio.Button value="countersign">会签审批</Radio.Button>
                  <Radio.Button value="anysign">或签审批</Radio.Button>
                </Radio.Group>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="minAmount"
                label="最小金额 (元)"
                rules={[
                  { required: true, message: '请输入最小金额' },
                  { type: 'number', min: 0, message: '金额不能为负数' },
                ]}
              >
                <InputNumber
                  size="large"
                  min={0}
                  style={{ width: '100%' }}
                  placeholder="0"
                  addonBefore="¥"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="maxAmount"
                label="最大金额 (元)"
                rules={[
                  { required: true, message: '请输入最大金额' },
                  { type: 'number', min: 0, message: '金额不能为负数' },
                ]}
                extra="0 表示无上限"
              >
                <InputNumber
                  size="large"
                  min={0}
                  style={{ width: '100%' }}
                  placeholder="0"
                  addonBefore="¥"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="requireFromPartyApproval"
                label="是否需要调出方审批"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="requireToPartyApproval"
                label="是否需要调入方审批"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="enabled"
                label="是否启用规则"
                valuePropName="checked"
              >
                <Switch defaultChecked />
              </Form.Item>
            </Col>
          </Row>

          <Divider />

          <div className="mb-4">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-medium text-gray-700">审批流程</label>
              <Button
                type="dashed"
                size="small"
                icon={<Plus className="w-3 h-3" />}
                onClick={handleAddBudgetRole}
                disabled={budgetChainRoles.length >= 5}
              >
                添加审批节点
              </Button>
            </div>

            <div className="space-y-2">
              {budgetChainRoles.map((role, index) => (
                <div key={index} className="flex items-center gap-2 bg-purple-50 p-2 rounded-lg">
                  <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 text-xs flex items-center justify-center font-medium">
                    {index + 1}
                  </span>
                  <Select
                    value={role}
                    onChange={(value) => handleBudgetRoleChange(index, value as UserRole)}
                    style={{ flex: 1 }}
                    size="small"
                  >
                    {availableRoles.map((r) => (
                      <Option key={r.value} value={r.value}>
                        {r.label}
                      </Option>
                    ))}
                  </Select>
                  <Space size={4}>
                    <Button
                      type="text"
                      size="small"
                      icon={<span>↑</span>}
                      onClick={() => handleMoveBudgetRole(index, 'up')}
                      disabled={index === 0}
                    />
                    <Button
                      type="text"
                      size="small"
                      icon={<span>↓</span>}
                      onClick={() => handleMoveBudgetRole(index, 'down')}
                      disabled={index === budgetChainRoles.length - 1}
                    />
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<Trash2 className="w-3 h-3" />}
                      onClick={() => handleRemoveBudgetRole(index)}
                      disabled={budgetChainRoles.length <= 1}
                    />
                  </Space>
                </div>
              ))}
            </div>

            {budgetChainRoles.length === 0 && (
              <Empty
                description="请添加审批节点"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            )}
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default ApprovalRules;
