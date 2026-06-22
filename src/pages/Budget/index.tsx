import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Tabs,
  Table,
  Card,
  Row,
  Col,
  Button,
  Select,
  DatePicker,
  Progress,
  Modal,
  Form,
  Input,
  Slider,
  Switch,
  Tag,
  Space,
  InputNumber,
  message,
  Spin,
  Empty,
  Popconfirm,
  Tooltip,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import {
  Wallet,
  Calendar,
  FileText,
  Settings,
  Download,
  Plus,
  Edit3,
  Save,
  X,
  Search,
  Filter,
  RefreshCw,
  AlertTriangle,
  Bell,
  Mail,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useBudgetStore } from '../../store/budgetStore';
import { useAppStore } from '../../store/appStore';
import { usePermission } from '../../hooks/usePermission';
import {
  getBudgets,
  updateBudget,
  getSystemConfig,
  updateSystemConfig,
  getStatistics,
  getExpenseReports,
  getDepartments,
  getExpenseCategories,
  getAllUsers,
} from '../../db/operations';
import {
  formatCurrency,
  formatPercent,
  getBudgetStatusColor,
  getBudgetStatusBgColor,
  generateId,
} from '../../utils/format';
import {
  formatDateTime,
  formatDate,
  getCurrentYear,
  getCurrentQuarter,
  getQuarterMonths,
} from '../../utils/date';
import {
  ROUTER_PATHS,
  DEFAULT_SYSTEM_CONFIG,
  EXPENSE_STATUS_LABELS,
  EXPENSE_STATUS_COLORS,
  USER_ROLE_LABELS,
} from '../../utils/constants';
import type {
  BudgetWithDepartment,
  BudgetAdjustment,
  ExpenseReportWithDetails,
  Department,
  ExpenseCategory,
  User,
  SystemConfig,
} from '../../types';
import type { ColumnType } from 'antd/es/table';

const { TabPane } = Tabs;
const { Option } = Select;
const { RangePicker } = DatePicker;
const { TextArea } = Input;

interface BudgetAdjustmentWithDetails extends BudgetAdjustment {
  departmentName?: string;
  operatorName?: string;
}

interface ExpenseConsumptionDetail {
  id: string;
  departmentId: string;
  departmentName: string;
  categoryId: string;
  categoryName: string;
  quarter: number;
  amount: number;
  reportIds: string[];
}

interface EditableCellProps {
  editing: boolean;
  dataIndex: string;
  title: string;
  inputType: 'number';
  record: BudgetWithDepartment;
  index: number;
  children: React.ReactNode;
}

interface EditableColumnType extends ColumnType<BudgetWithDepartment> {
  editable?: boolean;
}

const EditableCell: React.FC<EditableCellProps> = ({
  editing,
  dataIndex,
  title,
  inputType,
  record,
  index,
  children,
  ...restProps
}) => {
  return (
    <td {...restProps}>
      {editing ? (
        <Form.Item
          name={dataIndex}
          style={{ margin: 0 }}
          rules={[
            {
              required: true,
              message: `请输入${title}`,
            },
            {
              type: 'number',
              min: 0,
              message: `${title}不能为负数`,
            },
          ]}
        >
          <InputNumber
            style={{ width: '100%' }}
            min={0}
            precision={2}
            placeholder={`请输入${title}`}
          />
        </Form.Item>
      ) : (
        children
      )}
    </td>
  );
};

const BudgetManagement: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { systemConfig, loadSystemConfig } = useAppStore();
  const { budgets, loading, selectedYear, loadBudgets, updateBudget: updateBudgetInStore } = useBudgetStore();
  const { canManageBudget, canAdjustBudget, canViewAllData, canViewDepartmentData } = usePermission();

  const [activeTab, setActiveTab] = useState('setting');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const [editingKey, setEditingKey] = useState<string>('');
  const [form] = Form.useForm();

  const [adjustmentModalVisible, setAdjustmentModalVisible] = useState(false);
  const [adjustmentForm] = Form.useForm();
  const [adjustments, setAdjustments] = useState<BudgetAdjustmentWithDetails[]>([]);
  const [adjustmentLoading, setAdjustmentLoading] = useState(false);
  const [adjustmentFilterDept, setAdjustmentFilterDept] = useState<string>('');
  const [adjustmentDateRange, setAdjustmentDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);

  const [selectedQuarter, setSelectedQuarter] = useState<number>(getCurrentQuarter());
  const [consumptionDetails, setConsumptionDetails] = useState<ExpenseConsumptionDetail[]>([]);
  const [expandedRowKeys, setExpandedRowKeys] = useState<React.Key[]>([]);
  const [consumptionLoading, setConsumptionLoading] = useState(false);

  const [warningThreshold, setWarningThreshold] = useState(DEFAULT_SYSTEM_CONFIG.budgetWarningThreshold);
  const [criticalThreshold, setCriticalThreshold] = useState(DEFAULT_SYSTEM_CONFIG.budgetCriticalThreshold);
  const [notifyInApp, setNotifyInApp] = useState(true);
  const [notifyByEmail, setNotifyByEmail] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    const currentYear = getCurrentYear();
    for (let i = currentYear - 3; i <= currentYear + 1; i++) {
      years.push(i);
    }
    return years;
  }, []);

  useEffect(() => {
    const loadBaseData = async () => {
      try {
        const [depts, cats, userList] = await Promise.all([
          getDepartments(),
          getExpenseCategories(),
          getAllUsers(),
        ]);
        setDepartments(depts);
        setCategories(cats);
        setUsers(userList);
      } catch (error) {
        console.error('Failed to load base data:', error);
      }
    };
    loadBaseData();
    loadSystemConfig();
  }, [loadSystemConfig]);

  useEffect(() => {
    loadBudgets(selectedYear);
  }, [selectedYear, loadBudgets]);

  useEffect(() => {
    if (systemConfig) {
      setWarningThreshold(systemConfig.budgetWarningThreshold);
      setCriticalThreshold(systemConfig.budgetCriticalThreshold);
    }
  }, [systemConfig]);

  useEffect(() => {
    if (activeTab === 'adjustment') {
      loadAdjustments();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'consumption') {
      loadConsumptionDetails();
    }
  }, [activeTab, selectedQuarter, selectedYear]);

  const loadAdjustments = async () => {
    setAdjustmentLoading(true);
    try {
      const { db } = await import('../../db');
      const adjustmentList = await db.budgetAdjustments.orderBy('createdAt').reverse().toArray();
      
      const detailedAdjustments: BudgetAdjustmentWithDetails[] = await Promise.all(
        adjustmentList.map(async (adj) => {
          const budget = budgets.find(b => b.id === adj.budgetId);
          const operator = users.find(u => u.id === adj.operatorId);
          const dept = departments.find(d => d.id === budget?.departmentId);
          return {
            ...adj,
            departmentName: dept?.name,
            operatorName: operator?.name,
          };
        })
      );
      
      setAdjustments(detailedAdjustments);
    } catch (error) {
      console.error('Failed to load adjustments:', error);
      message.error('加载预算调整记录失败');
    } finally {
      setAdjustmentLoading(false);
    }
  };

  const loadConsumptionDetails = async () => {
    setConsumptionLoading(true);
    try {
      const [startMonth, endMonth] = getQuarterMonths(selectedQuarter);
      const startDate = `${selectedYear}-${String(startMonth).padStart(2, '0')}-01`;
      const endDate = `${selectedYear}-${String(endMonth).padStart(2, '0')}-${new Date(selectedYear, endMonth, 0).getDate()}`;

      const stats = await getStatistics({
        startDate,
        endDate,
      });

      const reports = await getExpenseReports({
        startDate,
        endDate,
        status: 'paid',
      });

      const detailsMap: Map<string, ExpenseConsumptionDetail> = new Map();

      for (const report of reports) {
        const key = `${report.departmentId}-${report.categoryId}`;
        const existing = detailsMap.get(key) || {
          id: generateId(),
          departmentId: report.departmentId,
          departmentName: report.departmentName || '-',
          categoryId: report.categoryId,
          categoryName: report.categoryName || '-',
          quarter: selectedQuarter,
          amount: 0,
          reportIds: [],
        };
        existing.amount += report.totalAmount;
        existing.reportIds.push(report.id);
        detailsMap.set(key, existing);
      }

      setConsumptionDetails(Array.from(detailsMap.values()));
    } catch (error) {
      console.error('Failed to load consumption details:', error);
      message.error('加载预算消耗明细失败');
    } finally {
      setConsumptionLoading(false);
    }
  };

  const isEditing = (record: BudgetWithDepartment) => record.id === editingKey;

  const edit = (record: BudgetWithDepartment) => {
    if (!canManageBudget) {
      message.warning('您没有权限编辑预算');
      return;
    }
    form.setFieldsValue({
      totalAmount: record.totalAmount,
      q1Amount: record.q1Amount,
      q2Amount: record.q2Amount,
      q3Amount: record.q3Amount,
      q4Amount: record.q4Amount,
    });
    setEditingKey(record.id);
  };

  const cancel = () => {
    setEditingKey('');
  };

  const save = async (id: string) => {
    try {
      const row = await form.validateFields();
      
      const quarterSum = row.q1Amount + row.q2Amount + row.q3Amount + row.q4Amount;
      if (Math.abs(quarterSum - row.totalAmount) > 0.01) {
        message.error('季度预算总和必须等于年度总预算');
        return;
      }

      const success = await updateBudgetInStore(id, row);
      if (success) {
        message.success('预算更新成功');
        setEditingKey('');
      } else {
        message.error('预算更新失败');
      }
    } catch (error) {
      console.error('Save error:', error);
    }
  };

  const handleYearChange = (year: number) => {
    loadBudgets(year);
  };

  const handleExportExcel = () => {
    const headers = [
      '部门名称',
      '年度总预算',
      '第一季度预算',
      '第二季度预算',
      '第三季度预算',
      '第四季度预算',
      '已使用金额',
      '剩余金额',
      '使用率(%)',
    ];

    const rows = budgets.map(b => [
      b.departmentName || '-',
      b.totalAmount.toFixed(2),
      b.q1Amount.toFixed(2),
      b.q2Amount.toFixed(2),
      b.q3Amount.toFixed(2),
      b.q4Amount.toFixed(2),
      b.usedAmount.toFixed(2),
      (b.totalAmount - b.usedAmount).toFixed(2),
      ((b.usedAmount / b.totalAmount) * 100).toFixed(1),
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(',')),
    ].join('\n');

    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `预算报表_${selectedYear}年_${formatDate(new Date().toISOString())}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    message.success('导出成功');
  };

  const handleAddAdjustment = () => {
    if (!canAdjustBudget) {
      message.warning('您没有权限申请预算调整');
      return;
    }
    adjustmentForm.resetFields();
    setAdjustmentModalVisible(true);
  };

  const handleAdjustmentSubmit = async () => {
    if (!user) return;
    try {
      const values = await adjustmentForm.validateFields();
      const budget = budgets.find(b => b.departmentId === values.departmentId && b.year === selectedYear);
      
      if (!budget) {
        message.error('未找到对应部门的预算数据');
        return;
      }

      const { db } = await import('../../db');
      const now = new Date().toISOString();
      const adjustmentAmount = values.adjustmentAmount;
      const newTotal = budget.totalAmount + adjustmentAmount;

      const adjustment: BudgetAdjustment = {
        id: generateId(),
        budgetId: budget.id,
        beforeAmount: budget.totalAmount,
        afterAmount: newTotal,
        adjustmentAmount,
        reason: values.reason,
        operatorId: user.id,
        approvalStatus: 'pending',
        createdAt: now,
      };

      await db.budgetAdjustments.add(adjustment);
      message.success('预算调整申请已提交，等待上级审批');
      setAdjustmentModalVisible(false);
      loadAdjustments();
    } catch (error) {
      console.error('Adjustment submit error:', error);
      message.error('提交失败');
    }
  };

  const handleApproveAdjustment = async (adjustment: BudgetAdjustmentWithDetails, approved: boolean) => {
    if (!canManageBudget) {
      message.warning('您没有权限审批预算调整');
      return;
    }
    try {
      const { db } = await import('../../db');
      
      if (approved) {
        await db.transaction('rw', [db.budgets, db.budgetAdjustments], async () => {
          await db.budgets.update(adjustment.budgetId, {
            totalAmount: adjustment.afterAmount,
            updatedAt: new Date().toISOString(),
          });
          await db.budgetAdjustments.update(adjustment.id, {
            approvalStatus: 'approved',
          });
        });
        message.success('预算调整已批准');
      } else {
        await db.budgetAdjustments.update(adjustment.id, {
          approvalStatus: 'rejected',
        });
        message.success('预算调整已驳回');
      }
      
      loadAdjustments();
      loadBudgets(selectedYear);
    } catch (error) {
      console.error('Approve adjustment error:', error);
      message.error('操作失败');
    }
  };

  const handleSaveConfig = async () => {
    if (warningThreshold >= criticalThreshold) {
      message.error('黄色预警阈值必须小于红色预警阈值');
      return;
    }

    setConfigSaving(true);
    try {
      await updateSystemConfig({
        budgetWarningThreshold: warningThreshold,
        budgetCriticalThreshold: criticalThreshold,
      });
      await loadSystemConfig();
      message.success('配置保存成功');
    } catch (error) {
      console.error('Save config error:', error);
      message.error('保存失败');
    } finally {
      setConfigSaving(false);
    }
  };

  const handleViewReports = (detail: ExpenseConsumptionDetail) => {
    navigate(`${ROUTER_PATHS.EXPENSE_MY}?departmentId=${detail.departmentId}&quarter=${selectedQuarter}&year=${selectedYear}`);
  };

  const filteredAdjustments = useMemo(() => {
    let result = [...adjustments];

    if (adjustmentFilterDept) {
      result = result.filter(a => a.departmentName?.includes(adjustmentFilterDept));
    }

    if (adjustmentDateRange?.[0] && adjustmentDateRange?.[1]) {
      const start = adjustmentDateRange[0].format('YYYY-MM-DD');
      const end = adjustmentDateRange[1].format('YYYY-MM-DD');
      result = result.filter(a => {
        const adjDate = a.createdAt.substring(0, 10);
        return adjDate >= start && adjDate <= end;
      });
    }

    return result;
  }, [adjustments, adjustmentFilterDept, adjustmentDateRange]);

  const groupedConsumptionDetails = useMemo(() => {
    const grouped: Record<string, ExpenseConsumptionDetail[]> = {};
    consumptionDetails.forEach(detail => {
      if (!grouped[detail.departmentId]) {
        grouped[detail.departmentId] = [];
      }
      grouped[detail.departmentId].push(detail);
    });
    return grouped;
  }, [consumptionDetails]);

  const getBudgetUsageRate = (budget: BudgetWithDepartment): number => {
    return budget.totalAmount > 0 ? budget.usedAmount / budget.totalAmount : 0;
  };

  const getQuarterBudgetUsageRate = (budget: BudgetWithDepartment, quarter: number): number => {
    const quarterAmounts = [budget.q1Amount, budget.q2Amount, budget.q3Amount, budget.q4Amount];
    const quarterBudget = quarterAmounts[quarter - 1] || 0;
    if (quarterBudget <= 0) return 0;
    
    const usedByQuarter = budget.usedAmount * (quarterBudget / budget.totalAmount);
    return usedByQuarter / quarterBudget;
  };

  const getApprovalStatusTag = (status: BudgetAdjustment['approvalStatus']) => {
    switch (status) {
      case 'pending':
        return <Tag color="processing">待审批</Tag>;
      case 'approved':
        return <Tag color="success">已批准</Tag>;
      case 'rejected':
        return <Tag color="error">已驳回</Tag>;
      default:
        return <Tag>未知</Tag>;
    }
  };

  const getRowClassName = (record: BudgetWithDepartment) => {
    const usageRate = getBudgetUsageRate(record);
    if (usageRate >= criticalThreshold / 100) {
      return 'over-budget-row';
    }
    if (usageRate >= warningThreshold / 100) {
      return 'warning-budget-row';
    }
    return '';
  };

  const budgetSettingColumns: EditableColumnType[] = [
    {
      title: '部门名称',
      dataIndex: 'departmentName',
      key: 'departmentName',
      width: 150,
      fixed: 'left',
      render: (text, record) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-gray-800">{text || '-'}</span>
          {getBudgetUsageRate(record) >= criticalThreshold / 100 && (
            <Tooltip title="预算超支">
              <AlertTriangle className="w-4 h-4 text-red-500 animate-pulse" />
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: '年度总预算',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 140,
      align: 'right',
      editable: true,
      render: (value: number) => <span className="font-mono font-semibold">{formatCurrency(value)}</span>,
    },
    {
      title: '第一季度预算',
      dataIndex: 'q1Amount',
      key: 'q1Amount',
      width: 130,
      align: 'right',
      editable: true,
      render: (value: number, record) => (
        <div>
          <span className="font-mono">{formatCurrency(value)}</span>
          <Progress
            percent={getQuarterBudgetUsageRate(record, 1) * 100}
            size="small"
            showInfo={false}
            strokeColor={getBudgetStatusColor(getQuarterBudgetUsageRate(record, 1))}
            trailColor="#f1f5f9"
            className="mt-1"
          />
        </div>
      ),
    },
    {
      title: '第二季度预算',
      dataIndex: 'q2Amount',
      key: 'q2Amount',
      width: 130,
      align: 'right',
      editable: true,
      render: (value: number, record) => (
        <div>
          <span className="font-mono">{formatCurrency(value)}</span>
          <Progress
            percent={getQuarterBudgetUsageRate(record, 2) * 100}
            size="small"
            showInfo={false}
            strokeColor={getBudgetStatusColor(getQuarterBudgetUsageRate(record, 2))}
            trailColor="#f1f5f9"
            className="mt-1"
          />
        </div>
      ),
    },
    {
      title: '第三季度预算',
      dataIndex: 'q3Amount',
      key: 'q3Amount',
      width: 130,
      align: 'right',
      editable: true,
      render: (value: number, record) => (
        <div>
          <span className="font-mono">{formatCurrency(value)}</span>
          <Progress
            percent={getQuarterBudgetUsageRate(record, 3) * 100}
            size="small"
            showInfo={false}
            strokeColor={getBudgetStatusColor(getQuarterBudgetUsageRate(record, 3))}
            trailColor="#f1f5f9"
            className="mt-1"
          />
        </div>
      ),
    },
    {
      title: '第四季度预算',
      dataIndex: 'q4Amount',
      key: 'q4Amount',
      width: 130,
      align: 'right',
      editable: true,
      render: (value: number, record) => (
        <div>
          <span className="font-mono">{formatCurrency(value)}</span>
          <Progress
            percent={getQuarterBudgetUsageRate(record, 4) * 100}
            size="small"
            showInfo={false}
            strokeColor={getBudgetStatusColor(getQuarterBudgetUsageRate(record, 4))}
            trailColor="#f1f5f9"
            className="mt-1"
          />
        </div>
      ),
    },
    {
      title: '已使用金额',
      dataIndex: 'usedAmount',
      key: 'usedAmount',
      width: 130,
      align: 'right',
      render: (value: number) => (
        <span className="font-mono text-emerald-600 font-semibold">{formatCurrency(value)}</span>
      ),
    },
    {
      title: '剩余金额',
      key: 'remainingAmount',
      width: 130,
      align: 'right',
      render: (_, record) => {
        const remaining = record.totalAmount - record.usedAmount;
        return (
          <span className={`font-mono font-semibold ${remaining < 0 ? 'text-red-600' : 'text-blue-600'}`}>
            {formatCurrency(remaining)}
          </span>
        );
      },
    },
    {
      title: '使用率',
      key: 'usageRate',
      width: 180,
      render: (_, record) => {
        const usageRate = getBudgetUsageRate(record);
        const color = getBudgetStatusColor(usageRate);
        return (
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-500">使用率</span>
              <span className="text-sm font-semibold font-mono" style={{ color }}>
                {formatPercent(usageRate)}
              </span>
            </div>
            <Progress
              percent={usageRate * 100}
              showInfo={false}
              strokeColor={{
                '0%': color,
                '100%': color,
              }}
              strokeWidth={10}
              trailColor="#f1f5f9"
            />
          </div>
        );
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      fixed: 'right',
      render: (_, record) => {
        const editable = isEditing(record);
        return editable ? (
          <Space size={8}>
            <Button
              type="text"
              size="small"
              icon={<Save className="w-4 h-4 text-green-500" />}
              onClick={() => save(record.id)}
            >
              保存
            </Button>
            <Button
              type="text"
              size="small"
              icon={<X className="w-4 h-4 text-red-500" />}
              onClick={cancel}
            >
              取消
            </Button>
          </Space>
        ) : (
          <Button
            type="text"
            size="small"
            icon={<Edit3 className="w-4 h-4" />}
            disabled={!canManageBudget}
            onClick={() => edit(record)}
          >
            编辑
          </Button>
        );
      },
    },
  ];

  const mergedBudgetColumns = budgetSettingColumns.map((col) => {
    if (!col.editable) {
      return col as ColumnType<BudgetWithDepartment>;
    }
    return {
      ...col,
      onCell: (record: BudgetWithDepartment) => ({
        record,
        inputType: 'number' as const,
        dataIndex: col.dataIndex as string,
        title: String(col.title),
        editing: isEditing(record),
      }),
    } as ColumnType<BudgetWithDepartment>;
  });

  const adjustmentColumns: ColumnsType<BudgetAdjustmentWithDetails> = [
    {
      title: '调整时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (text) => formatDateTime(text),
    },
    {
      title: '部门名称',
      dataIndex: 'departmentName',
      key: 'departmentName',
      width: 120,
    },
    {
      title: '调整前金额',
      dataIndex: 'beforeAmount',
      key: 'beforeAmount',
      width: 140,
      align: 'right',
      render: (value) => <span className="font-mono">{formatCurrency(value)}</span>,
    },
    {
      title: '调整后金额',
      dataIndex: 'afterAmount',
      key: 'afterAmount',
      width: 140,
      align: 'right',
      render: (value) => <span className="font-mono font-semibold">{formatCurrency(value)}</span>,
    },
    {
      title: '调整金额',
      dataIndex: 'adjustmentAmount',
      key: 'adjustmentAmount',
      width: 140,
      align: 'right',
      render: (value) => (
        <span className={`font-mono font-bold ${value >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          {value >= 0 ? '+' : ''}{formatCurrency(value)}
        </span>
      ),
    },
    {
      title: '调整原因',
      dataIndex: 'reason',
      key: 'reason',
      width: 200,
      ellipsis: true,
    },
    {
      title: '调整人',
      dataIndex: 'operatorName',
      key: 'operatorName',
      width: 100,
    },
    {
      title: '审批状态',
      dataIndex: 'approvalStatus',
      key: 'approvalStatus',
      width: 100,
      render: (status) => getApprovalStatusTag(status),
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      render: (_, record) => {
        if (record.approvalStatus !== 'pending') return null;
        if (!canManageBudget) return null;
        return (
          <Space size={4}>
            <Popconfirm
              title="确认批准该预算调整？"
              onConfirm={() => handleApproveAdjustment(record, true)}
              okText="确认"
              cancelText="取消"
            >
              <Button type="text" size="small" className="text-green-600">
                批准
              </Button>
            </Popconfirm>
            <Popconfirm
              title="确认驳回该预算调整？"
              onConfirm={() => handleApproveAdjustment(record, false)}
              okText="确认"
              cancelText="取消"
              okButtonProps={{ danger: true }}
            >
              <Button type="text" size="small" danger>
                驳回
              </Button>
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  const consumptionColumns: ColumnsType<ExpenseConsumptionDetail> = [
    {
      title: '费用类别',
      dataIndex: 'categoryName',
      key: 'categoryName',
      width: 150,
    },
    {
      title: 'Q1 消耗',
      key: 'q1',
      width: 120,
      align: 'right',
      render: (_, record) => {
        if (record.quarter !== 1) return <span className="text-gray-300">-</span>;
        return <span className="font-mono text-emerald-600">{formatCurrency(record.amount)}</span>;
      },
    },
    {
      title: 'Q2 消耗',
      key: 'q2',
      width: 120,
      align: 'right',
      render: (_, record) => {
        if (record.quarter !== 2) return <span className="text-gray-300">-</span>;
        return <span className="font-mono text-emerald-600">{formatCurrency(record.amount)}</span>;
      },
    },
    {
      title: 'Q3 消耗',
      key: 'q3',
      width: 120,
      align: 'right',
      render: (_, record) => {
        if (record.quarter !== 3) return <span className="text-gray-300">-</span>;
        return <span className="font-mono text-emerald-600">{formatCurrency(record.amount)}</span>;
      },
    },
    {
      title: 'Q4 消耗',
      key: 'q4',
      width: 120,
      align: 'right',
      render: (_, record) => {
        if (record.quarter !== 4) return <span className="text-gray-300">-</span>;
        return <span className="font-mono text-emerald-600">{formatCurrency(record.amount)}</span>;
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          icon={<ExternalLink className="w-3 h-3" />}
          onClick={() => handleViewReports(record)}
        >
          查看报销
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <style>{`
        .over-budget-row {
          background-color: #fef2f2 !important;
          border: 2px solid #ef4444 !important;
        }
        .over-budget-row:hover > td {
          background-color: #fee2e2 !important;
        }
        .warning-budget-row {
          background-color: #fffbeb !important;
          border: 2px solid #f59e0b !important;
        }
        .warning-budget-row:hover > td {
          background-color: #fef3c7 !important;
        }
        .editable-row:hover .editable-cell-value-wrap {
          padding: 4px 11px;
          border: 1px solid #d9d9d9;
          border-radius: 2px;
        }
        [data-theme='dark'] .editable-row:hover .editable-cell-value-wrap {
          border: 1px solid #434343;
        }
      `}</style>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">预算管理</h1>
          <p className="text-gray-500">管理部门预算、查看消耗明细、配置预警规则</p>
        </div>
        <div className="flex gap-3">
          <Button
            icon={<RefreshCw className="w-4 h-4" />}
            size="large"
            onClick={() => {
              loadBudgets(selectedYear);
              if (activeTab === 'adjustment') loadAdjustments();
              if (activeTab === 'consumption') loadConsumptionDetails();
              loadSystemConfig();
            }}
          >
            刷新
          </Button>
        </div>
      </div>

      <Card className="card">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'setting',
              label: (
                <span className="flex items-center gap-2">
                  <Wallet className="w-4 h-4" />
                  预算设定
                </span>
              ),
            },
            {
              key: 'adjustment',
              label: (
                <span className="flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  预算调整记录
                </span>
              ),
            },
            {
              key: 'consumption',
              label: (
                <span className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  预算消耗明细
                </span>
              ),
            },
            {
              key: 'warning',
              label: (
                <span className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  预算预警配置
                </span>
              ),
            },
          ]}
        />

        {activeTab === 'setting' && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">选择年度：</span>
                  <Select
                    value={selectedYear}
                    onChange={handleYearChange}
                    style={{ width: 150 }}
                    size="large"
                  >
                    {yearOptions.map(year => (
                      <Option key={year} value={year}>
                        {year} 年
                      </Option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="flex gap-3">
                <Button
                  icon={<Download className="w-4 h-4" />}
                  size="large"
                  onClick={handleExportExcel}
                >
                  导出Excel
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-green-500"></span>
                <span className="text-sm text-gray-600">正常 ({'<'} {warningThreshold}%)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-amber-500"></span>
                <span className="text-sm text-gray-600">预警 ({warningThreshold}%-{criticalThreshold}%)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500"></span>
                <span className="text-sm text-gray-600">超支 ({'>'} {criticalThreshold}%)</span>
              </div>
            </div>

            <Form form={form} component={false}>
              <Table
                components={{
                  body: {
                    cell: EditableCell,
                  },
                }}
                columns={mergedBudgetColumns}
                dataSource={budgets}
                rowKey="id"
                loading={loading}
                scroll={{ x: 1400 }}
                rowClassName={getRowClassName}
                pagination={{
                  showSizeChanger: true,
                  showQuickJumper: true,
                  showTotal: (total) => `共 ${total} 条记录`,
                  pageSizeOptions: ['10', '20', '50', '100'],
                }}
                locale={{
                  emptyText: (
                    <Empty description="暂无预算数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  ),
                }}
              />
            </Form>
          </div>
        )}

        {activeTab === 'adjustment' && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-gray-500" />
                <h3 className="font-semibold text-gray-800">筛选条件</h3>
              </div>
              <Button
                type="primary"
                icon={<Plus className="w-4 h-4" />}
                size="large"
                onClick={handleAddAdjustment}
                disabled={!canAdjustBudget}
              >
                新增预算调整
              </Button>
            </div>

            <Row gutter={[16, 16]} align="bottom">
              <Col xs={24} sm={12} md={6}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  部门名称
                </label>
                <Select
                  showSearch
                  placeholder="请选择部门"
                  allowClear
                  style={{ width: '100%' }}
                  size="large"
                  value={adjustmentFilterDept || undefined}
                  onChange={setAdjustmentFilterDept}
                >
                  {departments.map(dept => (
                    <Option key={dept.id} value={dept.name}>
                      {dept.name}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  调整时间范围
                </label>
                <RangePicker
                  value={adjustmentDateRange}
                  onChange={setAdjustmentDateRange}
                  style={{ width: '100%' }}
                  size="large"
                />
              </Col>
              <Col xs={24} sm={12} md={4}>
                <Button
                  icon={<RefreshCw className="w-4 h-4" />}
                  size="large"
                  onClick={() => {
                    setAdjustmentFilterDept('');
                    setAdjustmentDateRange(null);
                  }}
                >
                  重置
                </Button>
              </Col>
            </Row>

            <Table
              columns={adjustmentColumns}
              dataSource={filteredAdjustments}
              rowKey="id"
              loading={adjustmentLoading}
              scroll={{ x: 1200 }}
              pagination={{
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`,
                pageSizeOptions: ['10', '20', '50', '100'],
              }}
              locale={{
                emptyText: (
                  <Empty description="暂无调整记录" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ),
              }}
            />
          </div>
        )}

        {activeTab === 'consumption' && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">年度：</span>
                  <Select
                    value={selectedYear}
                    onChange={handleYearChange}
                    style={{ width: 120 }}
                    size="large"
                  >
                    {yearOptions.map(year => (
                      <Option key={year} value={year}>
                        {year} 年
                      </Option>
                    ))}
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">季度：</span>
                  <Select
                    value={selectedQuarter}
                    onChange={setSelectedQuarter}
                    style={{ width: 120 }}
                    size="large"
                  >
                    <Option value={1}>第一季度</Option>
                    <Option value={2}>第二季度</Option>
                    <Option value={3}>第三季度</Option>
                    <Option value={4}>第四季度</Option>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {Object.keys(groupedConsumptionDetails).length === 0 ? (
                <Empty description="该季度暂无消耗数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                Object.entries(groupedConsumptionDetails).map(([deptId, details]) => {
                  const deptName = details[0]?.departmentName || '-';
                  const deptTotal = details.reduce((sum, d) => sum + d.amount, 0);
                  const budget = budgets.find(b => b.departmentId === deptId && b.year === selectedYear);
                  const quarterBudget = budget ? [budget.q1Amount, budget.q2Amount, budget.q3Amount, budget.q4Amount][selectedQuarter - 1] : 0;
                  const usageRate = quarterBudget > 0 ? deptTotal / quarterBudget : 0;

                  return (
                    <Card
                      key={deptId}
                      className={`card ${usageRate >= criticalThreshold / 100 ? 'border-red-400' : usageRate >= warningThreshold / 100 ? 'border-amber-400' : ''}`}
                      size="small"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-gray-800 text-lg">{deptName}</h3>
                          {usageRate >= criticalThreshold / 100 && (
                            <Tag color="red">超支</Tag>
                          )}
                          {usageRate >= warningThreshold / 100 && usageRate < criticalThreshold / 100 && (
                            <Tag color="orange">预警</Tag>
                          )}
                        </div>
                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <p className="text-xs text-gray-500">季度预算</p>
                            <p className="text-lg font-bold font-mono text-gray-800">
                              {formatCurrency(quarterBudget)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-gray-500">已消耗</p>
                            <p className="text-lg font-bold font-mono text-emerald-600">
                              {formatCurrency(deptTotal)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-gray-500">使用率</p>
                            <p
                              className="text-lg font-bold font-mono"
                              style={{ color: getBudgetStatusColor(usageRate) }}
                            >
                              {formatPercent(usageRate)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <Progress
                        percent={usageRate * 100}
                        showInfo={false}
                        strokeColor={getBudgetStatusColor(usageRate)}
                        trailColor="#f1f5f9"
                        className="mb-4"
                      />

                      <Table
                        columns={consumptionColumns}
                        dataSource={details}
                        rowKey="id"
                        loading={consumptionLoading}
                        pagination={false}
                        size="small"
                      />
                    </Card>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === 'warning' && (
          <div className="mt-6 space-y-8">
            <Card className="card">
              <div className="flex items-center gap-2 mb-6">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                <h3 className="font-semibold text-gray-800 text-lg">预警阈值设置</h3>
              </div>

              <div className="max-w-3xl mx-auto space-y-8">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-amber-500"></div>
                      <label className="font-medium text-gray-700">黄色预警阈值</label>
                    </div>
                    <span className="text-2xl font-bold font-mono text-amber-600">
                      {warningThreshold}%
                    </span>
                  </div>
                  <Slider
                    min={50}
                    max={90}
                    step={1}
                    value={warningThreshold}
                    onChange={setWarningThreshold}
                    marks={{
                      50: '50%',
                      60: '60%',
                      70: '70%',
                      80: '80%',
                      90: '90%',
                    }}
                    tooltip={{
                      formatter: (value) => `${value}%`,
                    }}
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    当预算使用率达到该阈值时，系统将发出黄色预警通知
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-red-500"></div>
                      <label className="font-medium text-gray-700">红色预警阈值</label>
                    </div>
                    <span className="text-2xl font-bold font-mono text-red-600">
                      {criticalThreshold}%
                    </span>
                  </div>
                  <Slider
                    min={60}
                    max={100}
                    step={1}
                    value={criticalThreshold}
                    onChange={setCriticalThreshold}
                    marks={{
                      60: '60%',
                      70: '70%',
                      80: '80%',
                      90: '90%',
                      100: '100%',
                    }}
                    tooltip={{
                      formatter: (value) => `${value}%`,
                    }}
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    当预算使用率达到该阈值时，系统将发出红色预警通知
                  </p>
                </div>

                {warningThreshold >= criticalThreshold && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-semibold text-red-700 mb-1">配置错误</h4>
                        <p className="text-sm text-red-600">
                          黄色预警阈值必须小于红色预警阈值，请调整设置
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="h-px bg-gray-200"></div>

                <div>
                  <div className="flex items-center gap-2 mb-6">
                    <Bell className="w-5 h-5 text-blue-500" />
                    <h3 className="font-semibold text-gray-800 text-lg">通知方式配置</h3>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                          <Bell className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-800">页面内通知</h4>
                          <p className="text-sm text-gray-500">在系统通知中心显示预警消息</p>
                        </div>
                      </div>
                      <Switch
                        checked={notifyInApp}
                        onChange={setNotifyInApp}
                        size="default"
                      />
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                          <Mail className="w-6 h-6 text-purple-600" />
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-800">邮件通知</h4>
                          <p className="text-sm text-gray-500">发送预警邮件到相关负责人邮箱</p>
                        </div>
                      </div>
                      <Switch
                        checked={notifyByEmail}
                        onChange={setNotifyByEmail}
                        size="default"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-center pt-4">
                  <Button
                    type="primary"
                    size="large"
                    icon={<Save className="w-4 h-4" />}
                    onClick={handleSaveConfig}
                    loading={configSaving}
                    disabled={warningThreshold >= criticalThreshold}
                    className="h-12 px-8"
                  >
                    保存配置
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </Card>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-blue-600" />
            <span>新增预算调整</span>
          </div>
        }
        open={adjustmentModalVisible}
        onOk={handleAdjustmentSubmit}
        onCancel={() => setAdjustmentModalVisible(false)}
        okText="提交申请"
        cancelText="取消"
        width={500}
      >
        <Form form={adjustmentForm} layout="vertical" className="mt-4">
          <Form.Item
            name="departmentId"
            label="选择部门"
            rules={[{ required: true, message: '请选择部门' }]}
          >
            <Select
              placeholder="请选择要调整预算的部门"
              size="large"
              showSearch
            >
              {departments.map(dept => (
                <Option key={dept.id} value={dept.id}>
                  {dept.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="adjustmentAmount"
            label="调整金额"
            rules={[
              { required: true, message: '请输入调整金额' },
              { type: 'number', message: '请输入有效数字' },
            ]}
            extra="正数表示增加预算，负数表示减少预算"
          >
            <InputNumber
              style={{ width: '100%' }}
              size="large"
              placeholder="请输入调整金额"
              precision={2}
              min={-1000000}
              max={1000000}
              addonBefore="¥"
            />
          </Form.Item>

          <Form.Item
            name="reason"
            label="调整原因"
            rules={[
              { required: true, message: '请输入调整原因' },
              { min: 10, message: '调整原因至少10个字符' },
            ]}
          >
            <TextArea
              rows={4}
              placeholder="请详细说明预算调整的原因..."
              showCount
              maxLength={500}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default BudgetManagement;
