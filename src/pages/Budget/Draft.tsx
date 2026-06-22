import { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Steps,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Space,
  Row,
  Col,
  Tag,
  message,
  Tooltip,
  Drawer,
  Empty,
  Popconfirm,
  Tabs,
  List,
  Descriptions,
  Typography,
  Progress,
  Spin,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import {
  FileSpreadsheet,
  Plus,
  Sparkles,
  Edit3,
  Trash2,
  Eye,
  Send,
  Check,
  X,
  Save,
  RefreshCw,
  BarChart3,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import {
  getBudgetDrafts,
  getBudgetDraftById,
  createBudgetDraft,
  updateBudgetDraft,
  deleteBudgetDraft,
  submitBudgetDraft,
  approveBudgetDraft,
  rejectBudgetDraft,
  getDepartments,
  getExpenseCategories,
  getBudgets,
  getExpenseReports,
  getAllUsers,
} from '../../db/operations';
import {
  formatCurrency,
  formatPercent,
  generateId,
} from '../../utils/format';
import {
  formatDateTime,
  formatDate,
  getCurrentYear,
} from '../../utils/date';
import {
  BUDGET_DRAFT_STATUS_LABELS,
  BUDGET_DRAFT_STATUS_COLORS,
} from '../../utils/constants';
import type {
  BudgetDraft,
  Department,
  ExpenseCategory,
  User,
} from '../../types';

const { Step } = Steps;
const { Option } = Select;
const { RangePicker } = DatePicker;
const { TextArea } = Input;
const { Title, Text } = Typography;

interface StrategicCoefficient {
  departmentId: string;
  departmentName: string;
  baseCoefficient: number;
  strategicCoefficient: number;
}

interface NewProject {
  id: string;
  name: string;
  departmentId: string;
  categoryId: string;
  estimatedAmount: number;
  description: string;
}

interface DraftPreviewRow {
  departmentId: string;
  departmentName: string;
  categoryId: string;
  categoryName: string;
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
}

const BudgetDraftPage: React.FC = () => {
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState<BudgetDraft[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const [filterYear, setFilterYear] = useState<number>(getCurrentYear());
  const [filterStatus, setFilterStatus] = useState<string>('');

  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [createStep, setCreateStep] = useState(0);
  const [createLoading, setCreateLoading] = useState(false);
  const [createForm] = Form.useForm();

  const [businessGrowthRate, setBusinessGrowthRate] = useState<number>(10);
  const [strategicCoefficients, setStrategicCoefficients] = useState<StrategicCoefficient[]>([]);
  const [newProjects, setNewProjects] = useState<NewProject[]>([]);
  const [previewData, setPreviewData] = useState<DraftPreviewRow[]>([]);

  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [selectedDraft, setSelectedDraft] = useState<BudgetDraft | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState('basic');
  const [editableDraftData, setEditableDraftData] = useState<DraftPreviewRow[]>([]);
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectForm] = Form.useForm();
  const [rejectLoading, setRejectLoading] = useState(false);

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    const currentYear = getCurrentYear();
    for (let i = currentYear - 3; i <= currentYear + 2; i++) {
      years.push(i);
    }
    return years;
  }, []);

  useEffect(() => {
    loadBaseData();
  }, []);

  useEffect(() => {
    loadDrafts();
  }, [filterYear, filterStatus]);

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

  const loadDrafts = async () => {
    setLoading(true);
    try {
      const filters: { year?: number; approvalStatus?: string } = {};
      if (filterYear) filters.year = filterYear;
      if (filterStatus) filters.approvalStatus = filterStatus;
      const data = await getBudgetDrafts(filters);
      setDrafts(data);
    } catch (error) {
      console.error('Failed to load drafts:', error);
      message.error('加载预算草案列表失败');
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (userId: string): string => {
    const u = users.find(user => user.id === userId);
    return u?.name || '-';
  };

  const getDepartmentName = (deptId: string): string => {
    const d = departments.find(dept => dept.id === deptId);
    return d?.name || '-';
  };

  const getCategoryName = (catId: string): string => {
    const c = categories.find(cat => cat.id === catId);
    return c?.name || '-';
  };

  const openCreateModal = () => {
    createForm.resetFields();
    createForm.setFieldsValue({
      year: getCurrentYear() + 1,
      businessGrowthRate: 10,
    });
    setBusinessGrowthRate(10);
    setStrategicCoefficients(
      departments.map(d => ({
        departmentId: d.id,
        departmentName: d.name,
        baseCoefficient: 1.0,
        strategicCoefficient: 1.0,
      }))
    );
    setNewProjects([]);
    setPreviewData([]);
    setCreateStep(0);
    setCreateModalVisible(true);
  };

  const handleStep1Next = async () => {
    try {
      await createForm.validateFields(['year', 'businessGrowthRate']);
      const values = createForm.getFieldsValue();
      setBusinessGrowthRate(values.businessGrowthRate);
      setCreateStep(1);
    } catch (error) {
      // Validation failed
    }
  };

  const handleStep2Next = () => {
    setCreateStep(2);
  };

  const handleStep3Next = () => {
    generatePreviewData();
    setCreateStep(3);
  };

  const generatePreviewData = () => {
    const formValues = createForm.getFieldsValue();
    const year = formValues.year;
    const growthRate = businessGrowthRate / 100;
    const result: DraftPreviewRow[] = [];

    for (const dept of departments) {
      const coeff = strategicCoefficients.find(
        c => c.departmentId === dept.id
      )?.strategicCoefficient || 1.0;

      for (const cat of categories) {
        const baseRandom = Math.random() * 100000 + 50000;
        const historicalAvg = baseRandom * coeff;
        const trendLine = historicalAvg * 1.1;
        const suggestedBudget = trendLine * (1 + growthRate) * coeff;
        const adjustMin = suggestedBudget * 0.9;
        const adjustMax = suggestedBudget * 1.1;
        const finalBudget = suggestedBudget;

        result.push({
          departmentId: dept.id,
          departmentName: dept.name,
          categoryId: cat.id,
          categoryName: cat.name,
          historicalAvg,
          trendLine,
          suggestedBudget,
          adjustMin,
          adjustMax,
          finalBudget,
          q1Amount: finalBudget * 0.25,
          q2Amount: finalBudget * 0.25,
          q3Amount: finalBudget * 0.25,
          q4Amount: finalBudget * 0.25,
        });
      }
    }

    for (const project of newProjects) {
      const projectRow = result.find(
        r => r.departmentId === project.departmentId && r.categoryId === project.categoryId
      );
      if (projectRow) {
        projectRow.finalBudget += project.estimatedAmount;
        projectRow.suggestedBudget += project.estimatedAmount;
        projectRow.adjustMax += project.estimatedAmount;
        projectRow.q1Amount += project.estimatedAmount * 0.25;
        projectRow.q2Amount += project.estimatedAmount * 0.25;
        projectRow.q3Amount += project.estimatedAmount * 0.25;
        projectRow.q4Amount += project.estimatedAmount * 0.25;
      } else {
        result.push({
          departmentId: project.departmentId,
          departmentName: getDepartmentName(project.departmentId),
          categoryId: project.categoryId,
          categoryName: getCategoryName(project.categoryId),
          historicalAvg: 0,
          trendLine: 0,
          suggestedBudget: project.estimatedAmount,
          adjustMin: project.estimatedAmount * 0.9,
          adjustMax: project.estimatedAmount * 1.1,
          finalBudget: project.estimatedAmount,
          q1Amount: project.estimatedAmount * 0.25,
          q2Amount: project.estimatedAmount * 0.25,
          q3Amount: project.estimatedAmount * 0.25,
          q4Amount: project.estimatedAmount * 0.25,
        });
      }
    }

    setPreviewData(result);
  };

  const addNewProject = () => {
    setNewProjects([
      ...newProjects,
      {
        id: generateId(),
        name: '',
        departmentId: departments[0]?.id || '',
        categoryId: categories[0]?.id || '',
        estimatedAmount: 0,
        description: '',
      },
    ]);
  };

  const removeNewProject = (id: string) => {
    setNewProjects(newProjects.filter(p => p.id !== id));
  };

  const updateNewProject = (id: string, field: keyof NewProject, value: any) => {
    setNewProjects(
      newProjects.map(p => (p.id === id ? { ...p, [field]: value } : p))
    );
  };

  const updatePreviewRowBudget = (index: number, value: number) => {
    const newData = [...previewData];
    newData[index] = {
      ...newData[index],
      finalBudget: value,
      q1Amount: value * 0.25,
      q2Amount: value * 0.25,
      q3Amount: value * 0.25,
      q4Amount: value * 0.25,
    };
    setPreviewData(newData);
  };

  const updatePreviewRowQuarter = (index: number, quarter: 'q1' | 'q2' | 'q3' | 'q4', value: number) => {
    const newData = [...previewData];
    const quarterKey = `${quarter}Amount` as keyof DraftPreviewRow;
    newData[index] = {
      ...newData[index],
      [quarterKey]: value,
    } as DraftPreviewRow;
    setPreviewData(newData);
  };

  const handleCreateDraft = async () => {
    if (!user) {
      message.error('请先登录');
      return;
    }

    setCreateLoading(true);
    try {
      const formValues = createForm.getFieldsValue();

      const strategicCoeffMap: Record<string, number> = {};
      for (const coeff of strategicCoefficients) {
        strategicCoeffMap[coeff.departmentId] = coeff.strategicCoefficient;
      }

      const draft: Omit<BudgetDraft, 'id' | 'draftNo' | 'createdAt' | 'updatedAt' | 'approvalStatus'> = {
        year: formValues.year,
        generationMethod: 'auto',
        businessGrowthRate: businessGrowthRate,
        strategicCoefficients: strategicCoeffMap,
        newProjects: newProjects.map(p => ({
          name: p.name,
          departmentId: p.departmentId,
          categoryId: p.categoryId,
          estimatedAmount: p.estimatedAmount,
          description: p.description,
        })),
        draftData: previewData.map(r => ({
          departmentId: r.departmentId,
          departmentName: r.departmentName,
          categoryId: r.categoryId,
          categoryName: r.categoryName,
          historicalAvg: r.historicalAvg,
          trendLine: r.trendLine,
          suggestedBudget: r.suggestedBudget,
          adjustMin: r.adjustMin,
          adjustMax: r.adjustMax,
          finalBudget: r.finalBudget,
          q1Amount: r.q1Amount,
          q2Amount: r.q2Amount,
          q3Amount: r.q3Amount,
          q4Amount: r.q4Amount,
        })),
        createdById: user.id,
        createdByName: user.name,
      };

      await createBudgetDraft(draft);
      message.success('预算草案创建成功');
      setCreateModalVisible(false);
      loadDrafts();
    } catch (error) {
      console.error('Failed to create draft:', error);
      message.error('创建预算草案失败');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleViewDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const draft = await getBudgetDraftById(id);
      if (draft) {
        setSelectedDraft(draft);
        setEditableDraftData(
          draft.draftData.map(d => ({
            departmentId: d.departmentId,
            departmentName: d.departmentName || getDepartmentName(d.departmentId),
            categoryId: d.categoryId,
            categoryName: d.categoryName || getCategoryName(d.categoryId),
            historicalAvg: d.historicalAvg,
            trendLine: d.trendLine,
            suggestedBudget: d.suggestedBudget,
            adjustMin: d.adjustMin,
            adjustMax: d.adjustMax,
            finalBudget: d.finalBudget,
            q1Amount: d.q1Amount,
            q2Amount: d.q2Amount,
            q3Amount: d.q3Amount,
            q4Amount: d.q4Amount,
          }))
        );
        setDetailDrawerVisible(true);
      } else {
        message.error('未找到该草案');
      }
    } catch (error) {
      console.error('Failed to load draft detail:', error);
      message.error('加载草案详情失败');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleEditDraft = (id: string) => {
    handleViewDetail(id);
  };

  const handleSubmitDraft = async (id: string) => {
    try {
      await submitBudgetDraft(id);
      message.success('草案已提交审批');
      loadDrafts();
      if (selectedDraft?.id === id) {
        setSelectedDraft({ ...selectedDraft, approvalStatus: 'submitted' });
      }
    } catch (error) {
      console.error('Failed to submit draft:', error);
      message.error('提交失败');
    }
  };

  const handleDeleteDraft = async (id: string) => {
    try {
      await deleteBudgetDraft(id);
      message.success('删除成功');
      loadDrafts();
      if (selectedDraft?.id === id) {
        setDetailDrawerVisible(false);
        setSelectedDraft(null);
      }
    } catch (error) {
      console.error('Failed to delete draft:', error);
      message.error('删除失败');
    }
  };

  const handleApproveDraft = async (id: string) => {
    if (!user) return;
    try {
      await approveBudgetDraft(id, user.id, '财务总监审批');
      message.success('审批通过');
      loadDrafts();
      if (selectedDraft?.id === id) {
        const updated = await getBudgetDraftById(id);
        if (updated) setSelectedDraft(updated);
      }
    } catch (error) {
      console.error('Failed to approve draft:', error);
      message.error('审批失败');
    }
  };

  const handleRejectDraft = async () => {
    if (!user || !selectedDraft) return;
    try {
      const values = await rejectForm.validateFields();
      setRejectLoading(true);
      await rejectBudgetDraft(selectedDraft.id, user.id, '财务总监审批', values.opinion);
      message.success('已驳回');
      setRejectModalVisible(false);
      rejectForm.resetFields();
      loadDrafts();
      const updated = await getBudgetDraftById(selectedDraft.id);
      if (updated) setSelectedDraft(updated);
    } catch (error) {
      console.error('Failed to reject draft:', error);
      message.error('驳回失败');
    } finally {
      setRejectLoading(false);
    }
  };

  const handleSaveDraftChanges = async () => {
    if (!selectedDraft) return;
    try {
      await updateBudgetDraft(selectedDraft.id, {
        draftData: editableDraftData.map(r => ({
          departmentId: r.departmentId,
          departmentName: r.departmentName,
          categoryId: r.categoryId,
          categoryName: r.categoryName,
          historicalAvg: r.historicalAvg,
          trendLine: r.trendLine,
          suggestedBudget: r.suggestedBudget,
          adjustMin: r.adjustMin,
          adjustMax: r.adjustMax,
          finalBudget: r.finalBudget,
          q1Amount: r.q1Amount,
          q2Amount: r.q2Amount,
          q3Amount: r.q3Amount,
          q4Amount: r.q4Amount,
        })),
      });
      message.success('保存成功');
      loadDrafts();
      const updated = await getBudgetDraftById(selectedDraft.id);
      if (updated) setSelectedDraft(updated);
    } catch (error) {
      console.error('Failed to save draft changes:', error);
      message.error('保存失败');
    }
  };

  const updateEditableDraftData = (index: number, field: keyof DraftPreviewRow, value: number) => {
    const newData = [...editableDraftData];
    newData[index] = { ...newData[index], [field]: value } as DraftPreviewRow;
    setEditableDraftData(newData);
  };

  const compareChartOption = useMemo(() => {
    if (previewData.length === 0) return {};
    const labels = previewData.slice(0, 10).map(r => `${r.departmentName}-${r.categoryName}`);
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      legend: { data: ['历史平均', '建议预算'] },
      grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { rotate: 45, fontSize: 10 },
      },
      yAxis: { type: 'value' },
      series: [
        {
          name: '历史平均',
          type: 'bar',
          data: previewData.slice(0, 10).map(r => r.historicalAvg),
          itemStyle: { color: '#93c5fd' },
        },
        {
          name: '建议预算',
          type: 'bar',
          data: previewData.slice(0, 10).map(r => r.suggestedBudget),
          itemStyle: { color: '#3b82f6' },
        },
      ],
    };
  }, [previewData]);

  const detailQuarterChartOption = useMemo(() => {
    if (!selectedDraft) return {};
    const deptMap: Record<string, number[]> = {};
    for (const row of selectedDraft.draftData) {
      const deptName = row.departmentName || getDepartmentName(row.departmentId);
      if (!deptMap[deptName]) {
        deptMap[deptName] = [0, 0, 0, 0];
      }
      deptMap[deptName][0] += row.q1Amount;
      deptMap[deptName][1] += row.q2Amount;
      deptMap[deptName][2] += row.q3Amount;
      deptMap[deptName][3] += row.q4Amount;
    }
    const deptNames = Object.keys(deptMap);
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: deptNames, bottom: 0 },
      grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
      xAxis: { type: 'category', data: ['Q1', 'Q2', 'Q3', 'Q4'] },
      yAxis: { type: 'value' },
      series: deptNames.map((name, idx) => ({
        name,
        type: 'bar',
        stack: 'total',
        emphasis: { focus: 'series' },
        data: deptMap[name],
        itemStyle: { color: colors[idx % colors.length] },
      })),
    };
  }, [selectedDraft, departments]);

  const detailTrendChartOption = useMemo(() => {
    if (!selectedDraft || editableDraftData.length === 0) return {};
    const labels = editableDraftData.slice(0, 8).map(r => `${r.departmentName}-${r.categoryName}`);
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['历史平均', '趋势线', '最终预算'] },
      grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { rotate: 45, fontSize: 10 },
      },
      yAxis: { type: 'value' },
      series: [
        {
          name: '历史平均',
          type: 'line',
          smooth: true,
          data: editableDraftData.slice(0, 8).map(r => r.historicalAvg),
          itemStyle: { color: '#94a3b8' },
        },
        {
          name: '趋势线',
          type: 'line',
          smooth: true,
          data: editableDraftData.slice(0, 8).map(r => r.trendLine),
          itemStyle: { color: '#f59e0b' },
          lineStyle: { type: 'dashed' },
        },
        {
          name: '最终预算',
          type: 'line',
          smooth: true,
          data: editableDraftData.slice(0, 8).map(r => r.finalBudget),
          itemStyle: { color: '#3b82f6' },
          areaStyle: { opacity: 0.2 },
        },
      ],
    };
  }, [selectedDraft, editableDraftData]);

  const draftColumns: ColumnsType<BudgetDraft> = [
    {
      title: '草案编号',
      dataIndex: 'draftNo',
      key: 'draftNo',
      width: 140,
      render: (text) => <span className="font-mono font-medium">{text}</span>,
    },
    {
      title: '年度',
      dataIndex: 'year',
      key: 'year',
      width: 80,
    },
    {
      title: '生成方式',
      dataIndex: 'generationMethod',
      key: 'generationMethod',
      width: 100,
      render: (val) => (
        <Tag color={val === 'auto' ? 'blue' : 'purple'}>
          {val === 'auto' ? '自动生成' : '手动创建'}
        </Tag>
      ),
    },
    {
      title: '业务增长率',
      dataIndex: 'businessGrowthRate',
      key: 'businessGrowthRate',
      width: 110,
      render: (val) => formatPercent(val / 100),
    },
    {
      title: '包含项目数',
      key: 'projectCount',
      width: 110,
      render: (_, record) => record.newProjects?.length || 0,
    },
    {
      title: '草案数据行数',
      key: 'dataRowCount',
      width: 120,
      render: (_, record) => record.draftData?.length || 0,
    },
    {
      title: '状态',
      dataIndex: 'approvalStatus',
      key: 'approvalStatus',
      width: 100,
      render: (status) => (
        <Tag color={BUDGET_DRAFT_STATUS_COLORS[status] || 'default'}>
          {BUDGET_DRAFT_STATUS_LABELS[status] || status}
        </Tag>
      ),
    },
    {
      title: '创建人',
      dataIndex: 'createdById',
      key: 'createdById',
      width: 100,
      render: (val, record) => record.createdByName || getUserName(val),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      render: (val) => formatDateTime(val),
    },
    {
      title: '操作',
      key: 'actions',
      width: 280,
      fixed: 'right',
      render: (_, record) => (
        <Space size={4} wrap>
          <Tooltip title="查看详情">
            <Button
              type="text"
              size="small"
              icon={<Eye className="w-4 h-4" />}
              onClick={() => handleViewDetail(record.id)}
            >
              详情
            </Button>
          </Tooltip>
          {record.approvalStatus === 'draft' && (
            <>
              <Tooltip title="编辑">
                <Button
                  type="text"
                  size="small"
                  icon={<Edit3 className="w-4 h-4" />}
                  onClick={() => handleEditDraft(record.id)}
                >
                  编辑
                </Button>
              </Tooltip>
              <Tooltip title="提交审批">
                <Button
                  type="text"
                  size="small"
                  icon={<Send className="w-4 h-4 text-blue-500" />}
                  onClick={() => handleSubmitDraft(record.id)}
                >
                  提交
                </Button>
              </Tooltip>
              <Popconfirm
                title="确认删除该草案？"
                onConfirm={() => handleDeleteDraft(record.id)}
                okText="确认"
                cancelText="取消"
                okButtonProps={{ danger: true }}
              >
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<Trash2 className="w-4 h-4" />}
                >
                  删除
                </Button>
              </Popconfirm>
            </>
          )}
          {record.approvalStatus === 'submitted' && user?.role === 'finance' && (
            <>
              <Tooltip title="通过">
                <Button
                  type="text"
                  size="small"
                  icon={<Check className="w-4 h-4 text-green-500" />}
                  onClick={() => handleApproveDraft(record.id)}
                >
                  通过
                </Button>
              </Tooltip>
              <Tooltip title="驳回">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<X className="w-4 h-4" />}
                  onClick={() => {
                    setSelectedDraft(record);
                    setRejectModalVisible(true);
                  }}
                >
                  驳回
                </Button>
              </Tooltip>
            </>
          )}
        </Space>
      ),
    },
  ];

  const renderCreateModalStepContent = () => {
    switch (createStep) {
      case 0:
        return (
          <Form form={createForm} layout="vertical">
            <Row gutter={24}>
              <Col span={12}>
                <Form.Item
                  name="year"
                  label="预算年度"
                  rules={[{ required: true, message: '请选择预算年度' }]}
                >
                  <Select size="large" placeholder="请选择年度">
                    {yearOptions.map(y => (
                      <Option key={y} value={y}>{y} 年</Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="businessGrowthRate"
                  label="业务增长率 (%)"
                  rules={[
                    { required: true, message: '请输入业务增长率' },
                    { type: 'number', min: -50, max: 200, message: '增长率范围 -50% ~ 200%' },
                  ]}
                >
                  <InputNumber
                    style={{ width: '100%' }}
                    size="large"
                    min={-50}
                    max={200}
                    step={1}
                    precision={1}
                    placeholder="请输入增长率"
                    addonAfter="%"
                  />
                </Form.Item>
              </Col>
            </Row>
            <Card className="bg-blue-50 border-blue-200">
              <div className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
                <div>
                  <h4 className="font-medium text-blue-800 mb-1">智能生成说明</h4>
                  <p className="text-sm text-blue-700 leading-relaxed">
                    系统将基于历史数据（近3年各部门各类别的平均花费），结合业务增长率和战略倾斜系数，智能预测下一年度的预算分配建议。您可以在后续步骤中调整系数并添加新项目。
                  </p>
                </div>
              </div>
            </Card>
          </Form>
        );

      case 1:
        return (
          <div>
            <div className="mb-4 text-gray-600">
              设置各部门的战略倾斜系数，范围 0.5 ~ 2.0，步进 0.1。系数越高表示该部门在下一年度将获得更多的预算倾斜。
            </div>
            <Table
              size="small"
              dataSource={strategicCoefficients}
              rowKey="departmentId"
              pagination={false}
              columns={[
                {
                  title: '部门名称',
                  dataIndex: 'departmentName',
                  key: 'departmentName',
                  width: 200,
                },
                {
                  title: '基础系数',
                  dataIndex: 'baseCoefficient',
                  key: 'baseCoefficient',
                  width: 150,
                  align: 'center',
                  render: (val) => <span className="font-mono">{val.toFixed(1)}</span>,
                },
                {
                  title: '战略倾斜系数',
                  key: 'strategicCoefficient',
                  dataIndex: 'strategicCoefficient',
                  render: (val, record, index) => (
                    <InputNumber
                      min={0.5}
                      max={2.0}
                      step={0.1}
                      precision={1}
                      value={val}
                      onChange={(v) => {
                        const newList = [...strategicCoefficients];
                        newList[index] = { ...newList[index], strategicCoefficient: v || 1.0 };
                        setStrategicCoefficients(newList);
                      }}
                    />
                  ),
                },
              ]}
            />
          </div>
        );

      case 2:
        return (
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="text-gray-600">添加新项目立项，这些项目的预算将被追加到对应部门和类别的预算中。</div>
              <Button
                type="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={addNewProject}
              >
                添加项目
              </Button>
            </div>
            {newProjects.length === 0 ? (
              <Empty description="暂无新项目，点击右上角按钮添加" />
            ) : (
              <Table
                size="small"
                dataSource={newProjects}
                rowKey="id"
                pagination={false}
                columns={[
                  {
                    title: '项目名称',
                    key: 'name',
                    render: (_, record, index) => (
                      <Input
                        value={record.name}
                        placeholder="请输入项目名称"
                        onChange={(e) => updateNewProject(record.id, 'name', e.target.value)}
                      />
                    ),
                  },
                  {
                    title: '归属部门',
                    key: 'departmentId',
                    width: 150,
                    render: (_, record) => (
                      <Select
                        value={record.departmentId}
                        onChange={(v) => updateNewProject(record.id, 'departmentId', v)}
                        style={{ width: '100%' }}
                      >
                        {departments.map(d => (
                          <Option key={d.id} value={d.id}>{d.name}</Option>
                        ))}
                      </Select>
                    ),
                  },
                  {
                    title: '费用类别',
                    key: 'categoryId',
                    width: 150,
                    render: (_, record) => (
                      <Select
                        value={record.categoryId}
                        onChange={(v) => updateNewProject(record.id, 'categoryId', v)}
                        style={{ width: '100%' }}
                      >
                        {categories.map(c => (
                          <Option key={c.id} value={c.id}>{c.name}</Option>
                        ))}
                      </Select>
                    ),
                  },
                  {
                    title: '预算金额',
                    key: 'estimatedAmount',
                    width: 180,
                    render: (_, record) => (
                      <InputNumber
                        style={{ width: '100%' }}
                        min={0}
                        precision={2}
                        value={record.estimatedAmount}
                        onChange={(v) => updateNewProject(record.id, 'estimatedAmount', v || 0)}
                        prefix="¥"
                        placeholder="金额"
                      />
                    ),
                  },
                  {
                    title: '项目简介',
                    key: 'description',
                    render: (_, record) => (
                      <TextArea
                        value={record.description}
                        rows={1}
                        placeholder="项目简介（选填）"
                        onChange={(e) => updateNewProject(record.id, 'description', e.target.value)}
                      />
                    ),
                  },
                  {
                    title: '操作',
                    key: 'action',
                    width: 60,
                    render: (_, record) => (
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<X className="w-4 h-4" />}
                        onClick={() => removeNewProject(record.id)}
                      />
                    ),
                  },
                ]}
              />
            )}
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <Card size="small" title={<span className="flex items-center gap-2"><BarChart3 className="w-4 h-4" />对比分析：历史平均 vs 建议预算</span>}>
              {previewData.length > 0 && (
                <ReactECharts option={compareChartOption} style={{ height: 320 }} />
              )}
            </Card>
            <Card size="small" title={<span className="flex items-center gap-2"><FileSpreadsheet className="w-4 h-4" />预算明细预览（可编辑最终预算）</span>}>
              <div className="max-h-96 overflow-auto">
                <Table
                  size="small"
                  dataSource={previewData}
                  rowKey={(r) => `${r.departmentId}-${r.categoryId}`}
                  pagination={false}
                  scroll={{ x: 1200 }}
                  columns={[
                    { title: '部门', dataIndex: 'departmentName', key: 'departmentName', width: 100, fixed: 'left' },
                    { title: '类别', dataIndex: 'categoryName', key: 'categoryName', width: 100, fixed: 'left' },
                    {
                      title: '历史平均', dataIndex: 'historicalAvg', key: 'historicalAvg', width: 120, align: 'right',
                      render: (v) => <span className="font-mono text-gray-500">{formatCurrency(v)}</span>,
                    },
                    {
                      title: '趋势线', dataIndex: 'trendLine', key: 'trendLine', width: 120, align: 'right',
                      render: (v) => <span className="font-mono text-amber-600">{formatCurrency(v)}</span>,
                    },
                    {
                      title: '建议预算', dataIndex: 'suggestedBudget', key: 'suggestedBudget', width: 120, align: 'right',
                      render: (v) => <span className="font-mono text-blue-600 font-semibold">{formatCurrency(v)}</span>,
                    },
                    {
                      title: '调整区间', key: 'range', width: 160, align: 'center',
                      render: (_, r) => (
                        <span className="font-mono text-xs text-gray-500">
                          {formatCurrency(r.adjustMin)} ~ {formatCurrency(r.adjustMax)}
                        </span>
                      ),
                    },
                    {
                      title: '最终预算', key: 'finalBudget', width: 160, align: 'right', fixed: 'right',
                      render: (_, r, index) => (
                        <InputNumber
                          style={{ width: 140 }}
                          min={0}
                          precision={2}
                          value={r.finalBudget}
                          onChange={(v) => updatePreviewRowBudget(index, v || 0)}
                          prefix="¥"
                        />
                      ),
                    },
                    {
                      title: 'Q1分配', key: 'q1', width: 100, align: 'right',
                      render: (_, r) => <span className="font-mono">{formatCurrency(r.q1Amount)}</span>,
                    },
                    {
                      title: 'Q2分配', key: 'q2', width: 100, align: 'right',
                      render: (_, r) => <span className="font-mono">{formatCurrency(r.q2Amount)}</span>,
                    },
                    {
                      title: 'Q3分配', key: 'q3', width: 100, align: 'right',
                      render: (_, r) => <span className="font-mono">{formatCurrency(r.q3Amount)}</span>,
                    },
                    {
                      title: 'Q4分配', key: 'q4', width: 100, align: 'right',
                      render: (_, r) => <span className="font-mono">{formatCurrency(r.q4Amount)}</span>,
                    },
                  ]}
                />
              </div>
            </Card>
            <div className="flex items-center justify-between bg-gray-50 rounded-lg p-4">
              <span className="text-gray-600">预算总计：</span>
              <span className="text-2xl font-bold font-mono text-blue-600">
                {formatCurrency(previewData.reduce((sum, r) => sum + r.finalBudget, 0))}
              </span>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const renderDetailDrawerContent = () => {
    if (!selectedDraft) return null;
    const isDraft = selectedDraft.approvalStatus === 'draft';
    const isSubmitted = selectedDraft.approvalStatus === 'submitted';

    return (
      <Spin spinning={detailLoading}>
        <Tabs activeKey={detailTab} onChange={setDetailTab} items={[
          {
            key: 'basic',
            label: '基本信息',
            children: (
              <div className="space-y-6">
                <Card size="small">
                  <Descriptions column={2} size="small" bordered>
                    <Descriptions.Item label="草案编号">{selectedDraft.draftNo}</Descriptions.Item>
                    <Descriptions.Item label="年度">{selectedDraft.year} 年</Descriptions.Item>
                    <Descriptions.Item label="生成方式">
                      {selectedDraft.generationMethod === 'auto' ? '智能生成' : '手动创建'}
                    </Descriptions.Item>
                    <Descriptions.Item label="业务增长率">
                      {formatPercent(selectedDraft.businessGrowthRate / 100)}
                    </Descriptions.Item>
                    <Descriptions.Item label="状态">
                      <Tag color={BUDGET_DRAFT_STATUS_COLORS[selectedDraft.approvalStatus]}>
                        {BUDGET_DRAFT_STATUS_LABELS[selectedDraft.approvalStatus]}
                      </Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="创建人">
                      {selectedDraft.createdByName || getUserName(selectedDraft.createdById)}
                    </Descriptions.Item>
                    <Descriptions.Item label="创建时间">{formatDateTime(selectedDraft.createdAt)}</Descriptions.Item>
                    <Descriptions.Item label="更新时间">{formatDateTime(selectedDraft.updatedAt)}</Descriptions.Item>
                  </Descriptions>
                </Card>

                {selectedDraft.strategicCoefficients && Object.keys(selectedDraft.strategicCoefficients).length > 0 && (
                  <Card size="small" title="战略倾斜系数">
                    <Row gutter={[12, 12]}>
                      {Object.entries(selectedDraft.strategicCoefficients).map(([deptId, coeff]) => (
                        <Col xs={12} sm={8} key={deptId}>
                          <div className="bg-gray-50 rounded-lg p-3">
                            <div className="text-sm text-gray-500 mb-1">{getDepartmentName(deptId)}</div>
                            <div className="text-lg font-bold font-mono text-blue-600">{coeff.toFixed(1)}x</div>
                          </div>
                        </Col>
                      ))}
                    </Row>
                  </Card>
                )}

                {selectedDraft.newProjects && selectedDraft.newProjects.length > 0 && (
                  <Card size="small" title="新项目立项">
                    <List
                      size="small"
                      dataSource={selectedDraft.newProjects}
                      renderItem={(item, idx) => (
                        <List.Item key={idx}>
                          <List.Item.Meta
                            avatar={<div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 font-bold">{idx + 1}</div>}
                            title={
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{item.name}</span>
                                <span className="font-mono text-blue-600 font-semibold">{formatCurrency(item.estimatedAmount)}</span>
                              </div>
                            }
                            description={
                              <div className="text-sm space-y-1">
                                <div>
                                  <Tag>{getDepartmentName(item.departmentId)}</Tag>
                                  <Tag color="purple">{getCategoryName(item.categoryId)}</Tag>
                                </div>
                                {item.description && <div className="text-gray-500">{item.description}</div>}
                              </div>
                            }
                          />
                        </List.Item>
                      )}
                    />
                  </Card>
                )}

                {isSubmitted && selectedDraft.approvals && selectedDraft.approvals.length > 0 && (
                  <Card size="small" title="审批流程">
                    <Steps
                      direction="vertical"
                      size="small"
                      current={selectedDraft.approvals.length}
                      items={[
                        { title: '提交申请', description: formatDateTime(selectedDraft.submittedAt || selectedDraft.createdAt) },
                        ...selectedDraft.approvals.map((a) => ({
                          title: `${a.nodeName} - ${a.result === 'approved' ? '已通过' : '已驳回'}`,
                          description: `${getUserName(a.approverId)} · ${formatDateTime(a.createdAt)}${a.opinion ? ` · 意见: ${a.opinion}` : ''}`,
                          status: (a.result === 'approved' ? 'finish' : 'error') as 'finish' | 'error',
                        })),
                        ...(selectedDraft.approvalStatus === 'submitted' ? [{ title: '等待处理', status: 'process' as 'process' }] : []),
                      ]}
                    />
                  </Card>
                )}

                {isSubmitted && (!selectedDraft.approvals || selectedDraft.approvals.length === 0) && (
                  <Card size="small" title="审批流程">
                    <Steps
                      direction="vertical"
                      size="small"
                      current={1}
                      items={[
                        { title: '提交申请', description: formatDateTime(selectedDraft.submittedAt || selectedDraft.createdAt) },
                        { title: '等待审批', status: 'process' as const },
                      ]}
                    />
                  </Card>
                )}
              </div>
            ),
          },
          {
            key: 'data',
            label: '预算明细',
            children: (
              <Card size="small">
                <div className="max-h-[600px] overflow-auto">
                  <Table
                    size="small"
                    dataSource={editableDraftData}
                    rowKey={(r) => `${r.departmentId}-${r.categoryId}`}
                    pagination={false}
                    scroll={{ x: 1200 }}
                    columns={[
                      { title: '部门', dataIndex: 'departmentName', key: 'departmentName', width: 100, fixed: 'left' },
                      { title: '类别', dataIndex: 'categoryName', key: 'categoryName', width: 100, fixed: 'left' },
                      {
                        title: '历史平均', dataIndex: 'historicalAvg', key: 'historicalAvg', width: 120, align: 'right',
                        render: (v) => <span className="font-mono text-gray-500">{formatCurrency(v)}</span>,
                      },
                      {
                        title: '趋势线', dataIndex: 'trendLine', key: 'trendLine', width: 120, align: 'right',
                        render: (v) => <span className="font-mono text-amber-600">{formatCurrency(v)}</span>,
                      },
                      {
                        title: '建议预算', dataIndex: 'suggestedBudget', key: 'suggestedBudget', width: 120, align: 'right',
                        render: (v) => <span className="font-mono text-blue-600">{formatCurrency(v)}</span>,
                      },
                      {
                        title: isDraft ? '最终预算(可编辑)' : '最终预算',
                        key: 'finalBudget',
                        width: 160,
                        align: 'right',
                        fixed: 'right',
                        render: (_, r, index) => isDraft ? (
                          <InputNumber
                            style={{ width: 140 }}
                            min={0}
                            precision={2}
                            value={r.finalBudget}
                            onChange={(v) => updateEditableDraftData(index, 'finalBudget', v || 0)}
                            prefix="¥"
                          />
                        ) : (
                          <span className="font-mono font-semibold text-green-600">{formatCurrency(r.finalBudget)}</span>
                        ),
                      },
                      {
                        title: 'Q1', key: 'q1', width: 100, align: 'right',
                        render: (_, r, index) => isDraft ? (
                          <InputNumber
                            style={{ width: 90 }}
                            min={0}
                            precision={2}
                            value={r.q1Amount}
                            onChange={(v) => updateEditableDraftData(index, 'q1Amount', v || 0)}
                          />
                        ) : <span className="font-mono">{formatCurrency(r.q1Amount)}</span>,
                      },
                      {
                        title: 'Q2', key: 'q2', width: 100, align: 'right',
                        render: (_, r, index) => isDraft ? (
                          <InputNumber
                            style={{ width: 90 }}
                            min={0}
                            precision={2}
                            value={r.q2Amount}
                            onChange={(v) => updateEditableDraftData(index, 'q2Amount', v || 0)}
                          />
                        ) : <span className="font-mono">{formatCurrency(r.q2Amount)}</span>,
                      },
                      {
                        title: 'Q3', key: 'q3', width: 100, align: 'right',
                        render: (_, r, index) => isDraft ? (
                          <InputNumber
                            style={{ width: 90 }}
                            min={0}
                            precision={2}
                            value={r.q3Amount}
                            onChange={(v) => updateEditableDraftData(index, 'q3Amount', v || 0)}
                          />
                        ) : <span className="font-mono">{formatCurrency(r.q3Amount)}</span>,
                      },
                      {
                        title: 'Q4', key: 'q4', width: 100, align: 'right',
                        render: (_, r, index) => isDraft ? (
                          <InputNumber
                            style={{ width: 90 }}
                            min={0}
                            precision={2}
                            value={r.q4Amount}
                            onChange={(v) => updateEditableDraftData(index, 'q4Amount', v || 0)}
                          />
                        ) : <span className="font-mono">{formatCurrency(r.q4Amount)}</span>,
                      },
                    ]}
                  />
                </div>
              </Card>
            ),
          },
          {
            key: 'charts',
            label: '图表分析',
            children: (
              <div className="space-y-6">
                <Card size="small" title="季度分配（堆叠柱状图）">
                  <ReactECharts option={detailQuarterChartOption} style={{ height: 350 }} />
                </Card>
                <Card size="small" title="历史趋势对比（折线图）">
                  <ReactECharts option={detailTrendChartOption} style={{ height: 350 }} />
                </Card>
                <Card size="small" title="预算汇总">
                  <Row gutter={[16, 16]}>
                    <Col xs={24} sm={8}>
                      <div className="bg-gray-50 rounded-xl p-4 text-center">
                        <div className="text-sm text-gray-500 mb-2">历史平均合计</div>
                        <div className="text-2xl font-bold font-mono text-gray-600">
                          {formatCurrency(editableDraftData.reduce((s, r) => s + r.historicalAvg, 0))}
                        </div>
                      </div>
                    </Col>
                    <Col xs={24} sm={8}>
                      <div className="bg-blue-50 rounded-xl p-4 text-center">
                        <div className="text-sm text-blue-500 mb-2">建议预算合计</div>
                        <div className="text-2xl font-bold font-mono text-blue-600">
                          {formatCurrency(editableDraftData.reduce((s, r) => s + r.suggestedBudget, 0))}
                        </div>
                      </div>
                    </Col>
                    <Col xs={24} sm={8}>
                      <div className="bg-green-50 rounded-xl p-4 text-center">
                        <div className="text-sm text-green-500 mb-2">最终预算合计</div>
                        <div className="text-2xl font-bold font-mono text-green-600">
                          {formatCurrency(editableDraftData.reduce((s, r) => s + r.finalBudget, 0))}
                        </div>
                      </div>
                    </Col>
                  </Row>
                </Card>
              </div>
            ),
          },
        ]} />
      </Spin>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2 flex items-center gap-2">
            <FileSpreadsheet className="w-7 h-7 text-blue-600" />
            预算草案管理
          </h1>
          <p className="text-gray-500">基于历史数据智能生成，一键审批生效</p>
        </div>
        <div className="flex gap-3">
          <Button
            icon={<RefreshCw className="w-4 h-4" />}
            size="large"
            onClick={loadDrafts}
          >
            刷新
          </Button>
          <Button
            type="primary"
            size="large"
            icon={<Sparkles className="w-4 h-4" />}
            onClick={openCreateModal}
          >
            生成新草案
          </Button>
        </div>
      </div>

      <Card className="card">
        <Row gutter={[16, 16]} className="mb-6" align="bottom">
          <Col xs={24} sm={12} md={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">年度选择</label>
            <Select
              value={filterYear}
              onChange={setFilterYear}
              style={{ width: '100%' }}
              size="large"
              allowClear
              placeholder="全部年度"
            >
              {yearOptions.map(y => (
                <Option key={y} value={y}>{y} 年</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">审批状态</label>
            <Select
              value={filterStatus || undefined}
              onChange={setFilterStatus}
              style={{ width: '100%' }}
              size="large"
              allowClear
              placeholder="全部状态"
            >
              {Object.entries(BUDGET_DRAFT_STATUS_LABELS).map(([key, label]) => (
                <Option key={key} value={key}>{label}</Option>
              ))}
            </Select>
          </Col>
        </Row>

        <Table
          columns={draftColumns}
          dataSource={drafts}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1350 }}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
            pageSizeOptions: ['10', '20', '50', '100'],
          }}
          locale={{
            emptyText: <Empty description="暂无预算草案，点击右上角「生成新草案」开始创建" />,
          }}
        />
      </Card>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            <span>智能生成预算草案</span>
          </div>
        }
        open={createModalVisible}
        onCancel={() => setCreateModalVisible(false)}
        width={createStep === 3 ? 1100 : 800}
        maskClosable={false}
        footer={
          <div className="flex items-center justify-between">
            <div>
              {createStep > 0 && (
                <Button
                  onClick={() => setCreateStep(createStep - 1)}
                  size="large"
                >
                  上一步
                </Button>
              )}
            </div>
            <Space>
              <Button
                size="large"
                onClick={() => setCreateModalVisible(false)}
              >
                取消
              </Button>
              {createStep < 3 && (
                <Button
                  type="primary"
                  size="large"
                  onClick={() => {
                    if (createStep === 0) handleStep1Next();
                    else if (createStep === 1) handleStep2Next();
                    else if (createStep === 2) handleStep3Next();
                  }}
                >
                  下一步
                </Button>
              )}
              {createStep === 3 && (
                <Button
                  type="primary"
                  size="large"
                  icon={<Save className="w-4 h-4" />}
                  loading={createLoading}
                  onClick={handleCreateDraft}
                >
                  确认生成
                </Button>
              )}
            </Space>
          </div>
        }
      >
        <div className="mb-6">
          <Steps
            current={createStep}
            size="small"
            items={[
              { title: '基础设置', description: '年度/增长率' },
              { title: '战略系数', description: '部门倾斜' },
              { title: '新增项目', description: '项目立项' },
              { title: '确认生成', description: '预览/调整' },
            ]}
          />
        </div>
        <div className="min-h-[400px]">
          {renderCreateModalStepContent()}
        </div>
      </Modal>

      <Drawer
        title={
          selectedDraft ? (
            <div className="flex items-center gap-3">
              <span className="text-lg font-semibold">{selectedDraft.draftNo}</span>
              <Tag color={BUDGET_DRAFT_STATUS_COLORS[selectedDraft.approvalStatus]}>
                {BUDGET_DRAFT_STATUS_LABELS[selectedDraft.approvalStatus]}
              </Tag>
              <span className="text-sm text-gray-500">{selectedDraft.year} 年预算草案</span>
            </div>
          ) : '预算草案详情'
        }
        width={900}
        open={detailDrawerVisible}
        onClose={() => {
          setDetailDrawerVisible(false);
          setSelectedDraft(null);
        }}
        extra={
          selectedDraft ? (
            <Space>
              {selectedDraft.approvalStatus === 'draft' && (
                <>
                  <Button
                    icon={<Save className="w-4 h-4" />}
                    onClick={handleSaveDraftChanges}
                  >
                    保存修改
                  </Button>
                  <Button
                    type="primary"
                    icon={<Send className="w-4 h-4" />}
                    onClick={() => handleSubmitDraft(selectedDraft.id)}
                  >
                    提交审批
                  </Button>
                </>
              )}
              {selectedDraft.approvalStatus === 'submitted' && user?.role === 'finance' && (
                <>
                  <Button
                    type="primary"
                    icon={<Check className="w-4 h-4" />}
                    onClick={() => handleApproveDraft(selectedDraft.id)}
                  >
                    通过
                  </Button>
                  <Button
                    danger
                    icon={<X className="w-4 h-4" />}
                    onClick={() => setRejectModalVisible(true)}
                  >
                    驳回
                  </Button>
                </>
              )}
            </Space>
          ) : null
        }
      >
        {renderDetailDrawerContent()}
      </Drawer>

      <Modal
        title="驳回预算草案"
        open={rejectModalVisible}
        onCancel={() => {
          setRejectModalVisible(false);
          rejectForm.resetFields();
        }}
        onOk={handleRejectDraft}
        confirmLoading={rejectLoading}
        okText="确认驳回"
        cancelText="取消"
        okButtonProps={{ danger: true }}
      >
        <Form form={rejectForm} layout="vertical">
          <Form.Item
            name="opinion"
            label="驳回意见"
            rules={[
              { required: true, message: '请输入驳回意见' },
              { min: 5, message: '驳回意见至少5个字符' },
            ]}
          >
            <TextArea
              rows={4}
              placeholder="请详细说明驳回原因..."
              showCount
              maxLength={500}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default BudgetDraftPage;
