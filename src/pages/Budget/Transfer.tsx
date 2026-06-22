import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Card,
  Button,
  Table,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Steps,
  InputNumber,
  Space,
  Row,
  Col,
  Statistic,
  Tooltip,
  message,
  Empty,
  Drawer,
  Timeline,
  Progress,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  Repeat,
  Plus,
  Filter,
  Search,
  Eye,
  Edit3,
  Send,
  X,
  Check,
  Clock,
  FileText,
} from 'lucide-react';
import {
  getBudgetTransferRequests,
  createBudgetTransferRequest,
  updateBudgetTransferRequest,
  submitBudgetTransferRequest,
  approveBudgetTransferRequest,
  rejectBudgetTransferRequest,
  executeBudgetTransfer,
  getDepartments,
  getExpenseCategories,
  getProjects,
  getBudgetBalance,
} from '../../db/operations';
import {
  formatCurrency,
} from '../../utils/format';
import { formatDateTime } from '../../utils/date';
import {
  BUDGET_TRANSFER_TYPE_LABELS,
  BUDGET_DIMENSION_TYPE_LABELS,
  BUDGET_TRANSFER_STATUS_LABELS,
  BUDGET_TRANSFER_STATUS_COLORS,
} from '../../utils/constants';
import { useAuthStore } from '../../store/authStore';
import type {
  BudgetTransferRequest,
  BudgetTransferType,
  BudgetDimensionType,
  Department,
  ExpenseCategory,
  Project,
} from '../../types';

const { Option } = Select;
const { TextArea } = Input;

type TransferTypeKey = 'department' | 'category' | 'project' | 'quarter_advance';

interface TransferFormValues {
  transferType: TransferTypeKey;
  fromDimensionId?: string;
  toDimensionId?: string;
  fromAmount: number;
  reason: string;
  expectedBenefit?: string;
}

const QUARTER_OPTIONS = [
  { value: 'Q1', label: '第一季度 (Q1)' },
  { value: 'Q2', label: '第二季度 (Q2)' },
  { value: 'Q3', label: '第三季度 (Q3)' },
  { value: 'Q4', label: '第四季度 (Q4)' },
];

const STEP_ITEMS = [
  { title: '选择调剂类型', icon: <Repeat className="w-4 h-4" /> },
  { title: '选择调济维度', icon: <FileText className="w-4 h-4" /> },
  { title: '填写调济信息', icon: <Edit3 className="w-4 h-4" /> },
  { title: '预览并提交', icon: <Check className="w-4 h-4" /> },
];

const BudgetTransfer: React.FC = () => {
  const { user } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState<BudgetTransferRequest[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [fromBalance, setFromBalance] = useState<number>(0);

  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [createForm] = Form.useForm<TransferFormValues>();
  const [editMode, setEditMode] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [selectedRequest, setSelectedRequest] = useState<BudgetTransferRequest | null>(null);
  const [submitLoading, setSubmitLoading] = useState(false);

  useEffect(() => {
    loadBaseData();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('prefill') === 'true') {
      const transferType = (params.get('transferType') as TransferTypeKey) || 'department';
      const fromDimensionId = params.get('fromId') || '';
      const toDimensionId = params.get('toId') || '';
      const fromAmount = parseFloat(params.get('amount') || '0');
      const reason = params.get('reason') || '';

      if (departments.length > 0 || categories.length > 0 || projects.length > 0) {
        createForm.setFieldsValue({
          transferType,
          fromDimensionId,
          toDimensionId,
          fromAmount,
          reason,
        });
        setCreateModalVisible(true);
        setCurrentStep(2);

        navigate('/budget/transfer', { replace: true });
      }
    }
  }, [location.search, departments.length, categories.length, projects.length, createForm, navigate]);

  const loadBaseData = async () => {
    setLoading(true);
    try {
      const [reqs, depts, cats, projs] = await Promise.all([
        getBudgetTransferRequests(),
        getDepartments(),
        getExpenseCategories(),
        getProjects({ status: 'active' }),
      ]);
      setRequests(reqs);
      setDepartments(depts);
      setCategories(cats);
      setProjects(projs);
    } catch (error) {
      console.error('Failed to load data:', error);
      message.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  // 保留此函数以保持代码完整性，主要使用 loadBaseData 刷新所有数据
  const loadRequests = async () => {
    try {
      const reqs = await getBudgetTransferRequests();
      setRequests(reqs);
    } catch (error) {
      console.error('Failed to load requests:', error);
    }
  };

  const filteredRequests = useMemo(() => {
    let result = [...requests];
    if (statusFilter) {
      result = result.filter(r => r.status === statusFilter);
    }
    if (typeFilter) {
      result = result.filter(r => r.transferType === typeFilter);
    }
    if (searchKeyword) {
      const kw = searchKeyword.toLowerCase();
      result = result.filter(r =>
        r.requestNo.toLowerCase().includes(kw) ||
        (r.reason && r.reason.toLowerCase().includes(kw))
      );
    }
    return result;
  }, [requests, statusFilter, typeFilter, searchKeyword]);

  const handleCreateClick = () => {
    createForm.resetFields();
    setCurrentStep(0);
    setEditMode(false);
    setEditingId('');
    setCreateModalVisible(true);
  };

  const handleEditClick = (record: BudgetTransferRequest) => {
    if (record.status !== 'draft') return;
    createForm.setFieldsValue({
      transferType: record.transferType as TransferTypeKey,
      fromDimensionId: record.fromDimensionId,
      toDimensionId: record.toDimensionId,
      fromAmount: record.fromAmount,
      reason: record.reason,
      expectedBenefit: record.expectedBenefit,
    });
    setCurrentStep(0);
    setEditMode(true);
    setEditingId(record.id);
    setCreateModalVisible(true);
  };

  const handleViewDetail = (record: BudgetTransferRequest) => {
    setSelectedRequest(record);
    setDetailDrawerVisible(true);
  };

  const handleNextStep = async () => {
    try {
      if (currentStep === 0) {
        await createForm.validateFields(['transferType']);
      } else if (currentStep === 1) {
        await createForm.validateFields(['transferType', 'fromDimensionId', 'toDimensionId']);
        const values = createForm.getFieldsValue();
        if (values.fromDimensionId === values.toDimensionId) {
          message.warning('调出和调入维度不能相同');
          return;
        }
      } else if (currentStep === 2) {
        const values = await createForm.validateFields(['fromAmount', 'reason']);
        if (values.fromAmount > fromBalance) {
          message.error(`调出余额不足！可用余额：${formatCurrency(fromBalance)}`);
          return;
        }
        if (values.fromAmount <= 0) {
          message.error('调剂金额必须大于0');
          return;
        }
      }
      setCurrentStep(currentStep + 1);
    } catch {
      // 校验失败提示已由 antd 处理
    }
  };

  const handlePrevStep = () => {
    setCurrentStep(currentStep - 1);
  };

  const getAvailableBalance = async (
    type: BudgetTransferType,
    dimensionId?: string
  ): Promise<number> => {
    if (!dimensionId) return 0;
    try {
      let dimType: BudgetDimensionType = 'department';
      if (type === 'department') dimType = 'department';
      else if (type === 'category') dimType = 'category';
      else if (type === 'project') dimType = 'project';
      else if (type === 'quarter_advance') dimType = 'quarter';
      
      const balance = await getBudgetBalance(dimType, dimensionId);
      return balance.remainingAmount;
    } catch (error) {
      console.error('Get balance error:', error);
      return 0;
    }
  };

  const handleSubmit = async () => {
    if (!user) return;
    
    const values = await createForm.validateFields();
    const availableBalance = await getAvailableBalance(
      values.transferType as BudgetTransferType,
      values.fromDimensionId
    );
    if (values.fromAmount > availableBalance) {
      message.error(`调出余额不足！可用余额：${formatCurrency(availableBalance)}`);
      return;
    }
    if (values.fromAmount <= 0) {
      message.error('调剂金额必须大于0');
      return;
    }
    
    setSubmitLoading(true);
    try {
      const transferType = values.transferType as BudgetTransferType;

      let fromDimensionType: BudgetDimensionType = 'department';
      let toDimensionType: BudgetDimensionType = 'department';
      let fromDimensionName = '';
      let toDimensionName = '';

      if (transferType === 'department') {
        fromDimensionType = 'department';
        toDimensionType = 'department';
        fromDimensionName = departments.find(d => d.id === values.fromDimensionId)?.name || '';
        toDimensionName = departments.find(d => d.id === values.toDimensionId)?.name || '';
      } else if (transferType === 'category') {
        fromDimensionType = 'category';
        toDimensionType = 'category';
        fromDimensionName = categories.find(c => c.id === values.fromDimensionId)?.name || '';
        toDimensionName = categories.find(c => c.id === values.toDimensionId)?.name || '';
      } else if (transferType === 'project') {
        fromDimensionType = 'project';
        toDimensionType = 'project';
        fromDimensionName = projects.find(p => p.id === values.fromDimensionId)?.name || '';
        toDimensionName = projects.find(p => p.id === values.toDimensionId)?.name || '';
      } else if (transferType === 'quarter_advance') {
        fromDimensionType = 'quarter';
        toDimensionType = 'quarter';
        fromDimensionName = values.fromDimensionId || '';
        toDimensionName = values.toDimensionId || '';
      }

      const baseData = {
        transferType,
        fromDimensionType,
        fromDimensionId: values.fromDimensionId!,
        fromDimensionName,
        toDimensionType,
        toDimensionId: values.toDimensionId!,
        toDimensionName,
        fromAmount: values.fromAmount,
        toAmount: values.fromAmount,
        reason: values.reason,
        expectedBenefit: values.expectedBenefit,
        applicantId: user.id,
        applicantName: user.name,
      };

      if (editMode && editingId) {
        await updateBudgetTransferRequest(editingId, baseData, user.id);
        message.success('修改成功');
      } else {
        await createBudgetTransferRequest(baseData);
        message.success('申请创建成功');
      }

      setCreateModalVisible(false);
      createForm.resetFields();
      setCurrentStep(0);
      setEditMode(false);
      setEditingId('');
      await loadBaseData();
    } catch (error) {
      console.error('Submit error:', error);
      message.error('操作失败');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleSubmitApproval = async (record: BudgetTransferRequest) => {
    if (!user) return;
    try {
      await submitBudgetTransferRequest(record.id, user.id);
      message.success('已提交审批');
      await loadBaseData();
    } catch (error) {
      console.error('Submit approval error:', error);
      message.error('提交失败');
    }
  };

  const handleRevoke = async (record: BudgetTransferRequest) => {
    if (!user) return;
    Modal.confirm({
      title: '确认撤销',
      content: '撤销后该申请将无法恢复，确认继续？',
      okText: '确认撤销',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await updateBudgetTransferRequest(record.id, { status: 'revoked' as const }, user.id);
          message.success('申请已撤销');
          await loadBaseData();
        } catch (error) {
          console.error('Revoke error:', error);
          message.error('撤销失败');
        }
      },
    });
  };

  const handleApprove = async (record: BudgetTransferRequest) => {
    if (!user) return;
    try {
      await approveBudgetTransferRequest(record.id, user.id, '财务审核', '同意');
      await executeBudgetTransfer(record.id);
      message.success('审批通过，预算已调剂');
      await loadBaseData();
    } catch (error) {
      console.error('Approve error:', error);
      message.error('审批失败');
    }
  };

  const handleReject = async (record: BudgetTransferRequest) => {
    if (!user) return;
    Modal.confirm({
      title: '驳回申请',
      content: '请输入驳回原因：',
      okText: '确认驳回',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await rejectBudgetTransferRequest(record.id, user.id, '财务审核', '驳回申请');
          message.success('已驳回');
          await loadBaseData();
        } catch (error) {
          console.error('Reject error:', error);
          message.error('操作失败');
        }
      },
    });
  };

  const getDimensionName = (type: BudgetDimensionType, id: string): string => {
    if (type === 'department') {
      return departments.find(d => d.id === id)?.name || id;
    }
    if (type === 'category') {
      return categories.find(c => c.id === id)?.name || id;
    }
    if (type === 'project') {
      return projects.find(p => p.id === id)?.name || id;
    }
    return id;
  };

  const formTransferType = Form.useWatch('transferType', createForm);
  const formFromDimensionId = Form.useWatch('fromDimensionId', createForm);
  const formToDimensionId = Form.useWatch('toDimensionId', createForm);

  useEffect(() => {
    const updateBalance = async () => {
      if (formTransferType && formFromDimensionId) {
        const balance = await getAvailableBalance(formTransferType as BudgetTransferType, formFromDimensionId);
        setFromBalance(balance);
      } else {
        setFromBalance(0);
      }
    };
    updateBalance();
  }, [formTransferType, formFromDimensionId]);

  const columns: ColumnsType<BudgetTransferRequest> = [
    {
      title: '申请编号',
      dataIndex: 'requestNo',
      key: 'requestNo',
      width: 160,
      render: (text) => <span className="font-mono font-medium text-gray-800">{text}</span>,
    },
    {
      title: '调剂类型',
      dataIndex: 'transferType',
      key: 'transferType',
      width: 130,
      render: (type: BudgetTransferType) => (
        <Tag color="blue">{BUDGET_TRANSFER_TYPE_LABELS[type] || type}</Tag>
      ),
    },
    {
      title: '调出维度',
      dataIndex: 'fromDimensionName',
      key: 'fromDimensionName',
      width: 160,
      render: (text, record) => (
        <div>
          <div className="text-sm text-gray-800">{text || getDimensionName(record.fromDimensionType, record.fromDimensionId)}</div>
          <div className="text-xs text-gray-400">{BUDGET_DIMENSION_TYPE_LABELS[record.fromDimensionType]}</div>
        </div>
      ),
    },
    {
      title: '调入维度',
      dataIndex: 'toDimensionName',
      key: 'toDimensionName',
      width: 160,
      render: (text, record) => (
        <div>
          <div className="text-sm text-gray-800">{text || getDimensionName(record.toDimensionType, record.toDimensionId)}</div>
          <div className="text-xs text-gray-400">{BUDGET_DIMENSION_TYPE_LABELS[record.toDimensionType]}</div>
        </div>
      ),
    },
    {
      title: '金额',
      dataIndex: 'fromAmount',
      key: 'fromAmount',
      width: 140,
      align: 'right',
      render: (value: number) => (
        <span className="font-mono font-semibold text-emerald-600">{formatCurrency(value)}</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={BUDGET_TRANSFER_STATUS_COLORS[status]}>
          {BUDGET_TRANSFER_STATUS_LABELS[status] || status}
        </Tag>
      ),
    },
    {
      title: '申请人',
      dataIndex: 'applicantName',
      key: 'applicantName',
      width: 100,
    },
    {
      title: '提交时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      render: (text) => formatDateTime(text),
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
              onClick={() => handleViewDetail(record)}
            >
              查看
            </Button>
          </Tooltip>
          {record.status === 'draft' && (
            <>
              <Tooltip title="编辑">
                <Button
                  type="text"
                  size="small"
                  icon={<Edit3 className="w-4 h-4" />}
                  onClick={() => handleEditClick(record)}
                >
                  编辑
                </Button>
              </Tooltip>
              <Tooltip title="提交审批">
                <Button
                  type="text"
                  size="small"
                  icon={<Send className="w-4 h-4 text-blue-600" />}
                  onClick={() => handleSubmitApproval(record)}
                >
                  提交
                </Button>
              </Tooltip>
            </>
          )}
          {['submitted', 'approving'].includes(record.status) && user?.role === 'finance' && (
            <>
              <Tooltip title="审批通过">
                <Button
                  type="text"
                  size="small"
                  icon={<Check className="w-4 h-4 text-green-600" />}
                  onClick={() => handleApprove(record)}
                >
                  通过
                </Button>
              </Tooltip>
              <Tooltip title="驳回申请">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<X className="w-4 h-4" />}
                  onClick={() => handleReject(record)}
                >
                  驳回
                </Button>
              </Tooltip>
            </>
          )}
          {['draft', 'submitted', 'approving'].includes(record.status) && (
            <Tooltip title="撤销申请">
              <Button
                type="text"
                size="small"
                danger
                icon={<X className="w-4 h-4" />}
                onClick={() => handleRevoke(record)}
              >
                撤销
              </Button>
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <Form form={createForm} layout="vertical" className="mt-4">
            <Form.Item
              name="transferType"
              label="调剂类型"
              rules={[{ required: true, message: '请选择调剂类型' }]}
            >
              <Select
                size="large"
                placeholder="请选择调剂类型"
                options={[
                  { value: 'department', label: '部门间调剂' },
                  { value: 'category', label: '类别间调剂' },
                  { value: 'project', label: '项目间调剂' },
                  { value: 'quarter_advance', label: '季度预借' },
                ]}
              />
            </Form.Item>
            <div className="p-4 bg-gray-50 rounded-xl space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Repeat className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-medium text-gray-800">部门间调剂</h4>
                  <p className="text-sm text-gray-500">在不同部门之间进行预算余缺的调剂，适用于部门间业务协作场景</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <h4 className="font-medium text-gray-800">类别间调剂</h4>
                  <p className="text-sm text-gray-500">在同一部门内不同费用类别之间调剂预算，优化科目配置</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h4 className="font-medium text-gray-800">项目间调剂</h4>
                  <p className="text-sm text-gray-500">在不同项目之间调剂预算，支持跨项目资源灵活调配</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Clock className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h4 className="font-medium text-gray-800">季度预借</h4>
                  <p className="text-sm text-gray-500">将后续季度预算预借到当前季度使用，应对临时业务高峰</p>
                </div>
              </div>
            </div>
          </Form>
        );

      case 1:
        return (
          <Form form={createForm} layout="vertical" className="mt-4">
            {formTransferType === 'department' && (
              <Row gutter={24}>
                <Col span={12}>
                  <Form.Item
                    name="fromDimensionId"
                    label="调出部门"
                    rules={[{ required: true, message: '请选择调出部门' }]}
                  >
                    <Select
                      size="large"
                      placeholder="请选择调出部门"
                      showSearch
                      optionFilterProp="children"
                      onChange={() => {}}
                    >
                      {departments.map(dept => (
                        <Option key={dept.id} value={dept.id}>{dept.name}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                  {formFromDimensionId && (
                    <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                      <div className="text-xs text-green-600 mb-1">可用余额</div>
                      <div className="text-lg font-bold font-mono text-green-700">
                        {formatCurrency(fromBalance)}
                      </div>
                    </div>
                  )}
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="toDimensionId"
                    label="调入部门"
                    rules={[{ required: true, message: '请选择调入部门' }]}
                  >
                    <Select
                      size="large"
                      placeholder="请选择调入部门"
                      showSearch
                      optionFilterProp="children"
                    >
                      {departments.map(dept => (
                        <Option key={dept.id} value={dept.id}>{dept.name}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            )}

            {formTransferType === 'category' && (
              <Row gutter={24}>
                <Col span={12}>
                  <Form.Item
                    name="fromDimensionId"
                    label="调出类别"
                    rules={[{ required: true, message: '请选择调出类别' }]}
                  >
                    <Select
                      size="large"
                      placeholder="请选择调出类别"
                      showSearch
                      optionFilterProp="children"
                    >
                      {categories.map(cat => (
                        <Option key={cat.id} value={cat.id}>{cat.name}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                  {formFromDimensionId && (
                    <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                      <div className="text-xs text-green-600 mb-1">可用余额</div>
                      <div className="text-lg font-bold font-mono text-green-700">
                        {formatCurrency(fromBalance)}
                      </div>
                    </div>
                  )}
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="toDimensionId"
                    label="调入类别"
                    rules={[{ required: true, message: '请选择调入类别' }]}
                  >
                    <Select
                      size="large"
                      placeholder="请选择调入类别"
                      showSearch
                      optionFilterProp="children"
                    >
                      {categories.map(cat => (
                        <Option key={cat.id} value={cat.id}>{cat.name}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            )}

            {formTransferType === 'project' && (
              <Row gutter={24}>
                <Col span={12}>
                  <Form.Item
                    name="fromDimensionId"
                    label="调出项目"
                    rules={[{ required: true, message: '请选择调出项目' }]}
                  >
                    <Select
                      size="large"
                      placeholder="请选择调出项目"
                      showSearch
                      optionFilterProp="children"
                    >
                      {projects.map(proj => (
                        <Option key={proj.id} value={proj.id}>{proj.name} ({proj.code})</Option>
                      ))}
                    </Select>
                  </Form.Item>
                  {formFromDimensionId && (
                    <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                      <div className="text-xs text-green-600 mb-1">可用余额</div>
                      <div className="text-lg font-bold font-mono text-green-700">
                        {formatCurrency(fromBalance)}
                      </div>
                    </div>
                  )}
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="toDimensionId"
                    label="调入项目"
                    rules={[{ required: true, message: '请选择调入项目' }]}
                  >
                    <Select
                      size="large"
                      placeholder="请选择调入项目"
                      showSearch
                      optionFilterProp="children"
                    >
                      {projects.map(proj => (
                        <Option key={proj.id} value={proj.id}>{proj.name} ({proj.code})</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            )}

            {formTransferType === 'quarter_advance' && (
              <Row gutter={24}>
                <Col span={12}>
                  <Form.Item
                    name="fromDimensionId"
                    label="调出季度"
                    rules={[{ required: true, message: '请选择调出季度' }]}
                  >
                    <Select
                      size="large"
                      placeholder="请选择调出季度"
                      options={QUARTER_OPTIONS}
                    />
                  </Form.Item>
                  {formFromDimensionId && (
                    <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                      <div className="text-xs text-green-600 mb-1">可用余额</div>
                      <div className="text-lg font-bold font-mono text-green-700">
                        {formatCurrency(fromBalance)}
                      </div>
                    </div>
                  )}
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="toDimensionId"
                    label="调入季度"
                    rules={[{ required: true, message: '请选择调入季度' }]}
                  >
                    <Select
                      size="large"
                      placeholder="请选择调入季度"
                      options={QUARTER_OPTIONS}
                    />
                  </Form.Item>
                </Col>
              </Row>
            )}
          </Form>
        );

      case 2:
        return (
          <Form form={createForm} layout="vertical" className="mt-4">
            <Form.Item
              name="fromAmount"
              label="调剂金额"
              rules={[
                { required: true, message: '请输入调剂金额' },
                { type: 'number', min: 0.01, message: '金额必须大于0' },
              ]}
            >
              <InputNumber
                style={{ width: '100%' }}
                size="large"
                min={0}
                precision={2}
                placeholder="请输入调剂金额"
                addonBefore="¥"
              />
            </Form.Item>
            <Form.Item
              name="reason"
              label="调剂原因"
              rules={[
                { required: true, message: '请输入调剂原因' },
                { min: 10, message: '调剂原因至少10个字符' },
              ]}
            >
              <TextArea
                rows={4}
                placeholder="请详细说明预算调剂的原因和背景..."
                showCount
                maxLength={500}
              />
            </Form.Item>
            <Form.Item name="expectedBenefit" label="预期效益">
              <TextArea
                rows={3}
                placeholder="请描述此次预算调剂预期带来的业务效益..."
                showCount
                maxLength={500}
              />
            </Form.Item>
          </Form>
        );

      case 3: {
        const values = createForm.getFieldsValue();
        const fromName = formFromDimensionId
          ? (formTransferType === 'department'
              ? departments.find(d => d.id === formFromDimensionId)?.name
              : formTransferType === 'category'
                ? categories.find(c => c.id === formFromDimensionId)?.name
                : formTransferType === 'project'
                  ? projects.find(p => p.id === formFromDimensionId)?.name
                  : formFromDimensionId)
          : '-';
        const toName = formToDimensionId
          ? (formTransferType === 'department'
              ? departments.find(d => d.id === formToDimensionId)?.name
              : formTransferType === 'category'
                ? categories.find(c => c.id === formToDimensionId)?.name
                : formTransferType === 'project'
                  ? projects.find(p => p.id === formToDimensionId)?.name
                  : formToDimensionId)
          : '-';

        return (
          <div className="mt-4 space-y-6">
            <div className="p-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl border border-blue-100">
              <div className="flex items-center gap-2 mb-4">
                <FileText className="w-5 h-5 text-blue-600" />
                <h3 className="text-lg font-semibold text-gray-800">申请信息预览</h3>
              </div>
              <Row gutter={[24, 24]}>
                <Col span={12}>
                  <Statistic
                    title="调剂类型"
                    value={BUDGET_TRANSFER_TYPE_LABELS[values.transferType || 'department'] || '-'}
                    valueStyle={{ fontSize: '16px', fontWeight: 600 }}
                  />
                </Col>
                <Col span={12}>
                  <Statistic
                    title="调剂金额"
                    value={values.fromAmount || 0}
                    precision={2}
                    prefix="¥"
                    valueStyle={{ fontSize: '20px', color: '#059669', fontWeight: 700 }}
                  />
                </Col>
              </Row>
            </div>

            <Row gutter={24}>
              <Col span={12}>
                <Card size="small" className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
                  <div className="text-xs text-green-600 font-medium mb-1">调出维度</div>
                  <div className="text-sm text-gray-500 mb-1">
                    {values.transferType === 'department' ? '部门' : values.transferType === 'category' ? '费用类别' : values.transferType === 'project' ? '项目' : '季度'}
                  </div>
                  <div className="text-lg font-bold text-gray-800">{fromName}</div>
                  <div className="mt-3 pt-3 border-t border-green-200">
                    <div className="text-xs text-gray-500">可用余额</div>
                    <div className="font-mono text-green-700 font-semibold">
                      {formatCurrency(fromBalance)}
                    </div>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small" className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
                  <div className="text-xs text-blue-600 font-medium mb-1">调入维度</div>
                  <div className="text-sm text-gray-500 mb-1">
                    {values.transferType === 'department' ? '部门' : values.transferType === 'category' ? '费用类别' : values.transferType === 'project' ? '项目' : '季度'}
                  </div>
                  <div className="text-lg font-bold text-gray-800">{toName}</div>
                  <div className="mt-3 pt-3 border-t border-blue-200">
                    <div className="text-xs text-gray-500">调剂后余额</div>
                    <div className="font-mono text-blue-700 font-semibold">
                      {formatCurrency((values.fromAmount || 0))}
                    </div>
                  </div>
                </Card>
              </Col>
            </Row>

            <Card size="small" title={<span className="font-medium">调剂原因</span>}>
              <p className="text-gray-700 whitespace-pre-wrap">{values.reason || '-'}</p>
            </Card>

            {values.expectedBenefit && (
              <Card size="small" title={<span className="font-medium">预期效益</span>}>
                <p className="text-gray-700 whitespace-pre-wrap">{values.expectedBenefit}</p>
              </Card>
            )}

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <p className="font-medium">提交须知</p>
                  <p className="mt-1">提交后申请将进入审批流程，请确保信息准确无误。审批通过后预算将自动划转。</p>
                </div>
              </div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const getApprovalSteps = (request: BudgetTransferRequest) => {
    const steps = [
      { title: '提交申请', description: request.submittedAt ? formatDateTime(request.submittedAt) : '未提交' },
      { title: '部门审批', description: '' },
      { title: '财务审核', description: '' },
      { title: '执行完成', description: request.executedAt ? formatDateTime(request.executedAt) : '' },
    ];

    let current = 0;
    if (request.status === 'draft') current = 0;
    else if (request.status === 'submitted') current = 0;
    else if (request.status === 'approving') current = 1;
    else if (request.status === 'approved') current = 3;
    else if (request.status === 'rejected') current = 1;
    else if (request.status === 'revoked') current = 0;

    if (request.approvals && request.approvals.length > 0) {
      request.approvals.forEach((approval, idx) => {
        const stepIdx = idx + 1;
        if (stepIdx < steps.length) {
          steps[stepIdx].description = `${approval.approverName || '审批人'} · ${formatDateTime(approval.createdAt)} · ${approval.result === 'approved' ? '通过' : '驳回'}`;
        }
      });
      current = Math.max(current, request.approvals.length);
    }

    return { steps, current, status: request.status === 'rejected' ? 'error' : request.status === 'revoked' ? 'error' : 'process' };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">预算调剂申请</h1>
          <p className="text-gray-500">灵活调剂预算余缺，优化资源配置</p>
        </div>
        <Button
          type="primary"
          size="large"
          icon={<Plus className="w-4 h-4" />}
          onClick={handleCreateClick}
          className="h-11 px-6"
        >
          新建申请
        </Button>
      </div>

      <Card className="card">
        <div className="flex flex-wrap items-center gap-4 mb-6">
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-gray-500" />
            <span className="font-medium text-gray-700">筛选条件</span>
          </div>
        </div>

        <Row gutter={[16, 16]} align="bottom">
          <Col xs={24} sm={12} md={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">状态</label>
            <Select
              placeholder="全部状态"
              allowClear
              style={{ width: '100%' }}
              size="large"
              value={statusFilter || undefined}
              onChange={setStatusFilter}
            >
              {Object.entries(BUDGET_TRANSFER_STATUS_LABELS).map(([key, label]) => (
                <Option key={key} value={key}>{label}</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">调剂类型</label>
            <Select
              placeholder="全部类型"
              allowClear
              style={{ width: '100%' }}
              size="large"
              value={typeFilter || undefined}
              onChange={setTypeFilter}
            >
              {Object.entries(BUDGET_TRANSFER_TYPE_LABELS).map(([key, label]) => (
                <Option key={key} value={key}>{label}</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <label className="block text-sm font-medium text-gray-700 mb-1">搜索</label>
            <Input
              size="large"
              prefix={<Search className="w-4 h-4 text-gray-400" />}
              placeholder="搜索申请编号、调剂原因"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Button
              size="large"
              icon={<Filter className="w-4 h-4" />}
              onClick={() => {
                setStatusFilter('');
                setTypeFilter('');
                setSearchKeyword('');
              }}
            >
              重置
            </Button>
          </Col>
        </Row>

        <div className="mt-6">
          <Table
            columns={columns}
            dataSource={filteredRequests}
            rowKey="id"
            loading={loading}
            scroll={{ x: 1400 }}
            pagination={{
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 条记录`,
              pageSizeOptions: ['10', '20', '50', '100'],
            }}
            locale={{
              emptyText: (
                <Empty description="暂无调剂申请" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ),
            }}
          />
        </div>
      </Card>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Repeat className="w-5 h-5 text-blue-600" />
            <span>{editMode ? '编辑调剂申请' : '新建调剂申请'}</span>
          </div>
        }
        open={createModalVisible}
        onCancel={() => setCreateModalVisible(false)}
        footer={null}
        width={720}
        destroyOnClose
      >
        <div className="px-4">
          <Steps
            current={currentStep}
            items={STEP_ITEMS}
            className="mb-6"
          />
          {renderStepContent()}
          <div className="flex justify-between mt-8 pt-6 border-t border-gray-100">
            <Button
              size="large"
              disabled={currentStep === 0}
              onClick={handlePrevStep}
            >
              上一步
            </Button>
            <Space>
              <Button size="large" onClick={() => setCreateModalVisible(false)}>
                取消
              </Button>
              {currentStep < 3 ? (
                <Button type="primary" size="large" onClick={handleNextStep}>
                  下一步
                </Button>
              ) : (
                <Button
                  type="primary"
                  size="large"
                  icon={<Check className="w-4 h-4" />}
                  loading={submitLoading}
                  onClick={handleSubmit}
                >
                  {editMode ? '保存修改' : '提交申请'}
                </Button>
              )}
            </Space>
          </div>
        </div>
      </Modal>

      <Drawer
        title={
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <span>申请详情</span>
          </div>
        }
        width={640}
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        destroyOnClose
      >
        {selectedRequest && (
          <div className="space-y-6 pb-8">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
              <div>
                <div className="text-xs text-gray-500">申请编号</div>
                <div className="font-mono font-bold text-lg text-gray-800">{selectedRequest.requestNo}</div>
              </div>
              <Tag color={BUDGET_TRANSFER_STATUS_COLORS[selectedRequest.status]} className="px-3 py-1">
                {BUDGET_TRANSFER_STATUS_LABELS[selectedRequest.status]}
              </Tag>
            </div>

            <Row gutter={[16, 16]}>
              <Col span={12}>
                <div className="text-xs text-gray-500 mb-1">调剂类型</div>
                <div className="font-medium text-gray-800">
                  {BUDGET_TRANSFER_TYPE_LABELS[selectedRequest.transferType]}
                </div>
              </Col>
              <Col span={12}>
                <div className="text-xs text-gray-500 mb-1">调剂金额</div>
                <div className="font-mono font-bold text-lg text-emerald-600">
                  {formatCurrency(selectedRequest.fromAmount)}
                </div>
              </Col>
              <Col span={12}>
                <div className="text-xs text-gray-500 mb-1">申请人</div>
                <div className="font-medium text-gray-800">
                  {selectedRequest.applicantName || user?.name || '-'}
                </div>
              </Col>
              <Col span={12}>
                <div className="text-xs text-gray-500 mb-1">创建时间</div>
                <div className="font-medium text-gray-800">
                  {formatDateTime(selectedRequest.createdAt)}
                </div>
              </Col>
            </Row>

            <Card size="small">
              <Row gutter={16} align="middle">
                <Col span={10}>
                  <div className="p-4 bg-green-50 rounded-xl border border-green-100">
                    <div className="text-xs text-green-600 font-medium mb-1">调出维度</div>
                    <div className="text-xs text-gray-500 mb-2">
                      {BUDGET_DIMENSION_TYPE_LABELS[selectedRequest.fromDimensionType]}
                    </div>
                    <div className="text-base font-bold text-gray-800">
                      {selectedRequest.fromDimensionName || getDimensionName(selectedRequest.fromDimensionType, selectedRequest.fromDimensionId)}
                    </div>
                  </div>
                </Col>
                <Col span={4} className="flex justify-center">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <Repeat className="w-5 h-5 text-blue-600" />
                  </div>
                </Col>
                <Col span={10}>
                  <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                    <div className="text-xs text-blue-600 font-medium mb-1">调入维度</div>
                    <div className="text-xs text-gray-500 mb-2">
                      {BUDGET_DIMENSION_TYPE_LABELS[selectedRequest.toDimensionType]}
                    </div>
                    <div className="text-base font-bold text-gray-800">
                      {selectedRequest.toDimensionName || getDimensionName(selectedRequest.toDimensionType, selectedRequest.toDimensionId)}
                    </div>
                  </div>
                </Col>
              </Row>
            </Card>

            <Card size="small" title={<span className="font-medium">调剂原因</span>}>
              <p className="text-gray-700 whitespace-pre-wrap">{selectedRequest.reason}</p>
            </Card>

            {selectedRequest.expectedBenefit && (
              <Card size="small" title={<span className="font-medium">预期效益</span>}>
                <p className="text-gray-700 whitespace-pre-wrap">{selectedRequest.expectedBenefit}</p>
              </Card>
            )}

            <Card
              size="small"
              title={
                <div className="flex items-center gap-2">
                  <Progress className="w-4 h-4 text-blue-600" />
                  <span className="font-medium">审批流程</span>
                </div>
              }
            >
              {(() => {
                const { steps, current, status } = getApprovalSteps(selectedRequest);
                return (
                  <Steps
                    direction="vertical"
                    current={current}
                    status={status as any}
                    items={steps.map(s => ({
                      title: s.title,
                      description: <span className="text-xs text-gray-500">{s.description || '待处理'}</span>,
                    }))}
                  />
                );
              })()}
            </Card>

            <Card
              size="small"
              title={
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-500" />
                  <span className="font-medium">审计日志</span>
                </div>
              }
            >
              <Timeline
                items={(selectedRequest.auditLog || []).map(log => ({
                  color: log.action.includes('驳回') || log.action.includes('撤销')
                    ? 'red'
                    : log.action.includes('通过')
                      ? 'green'
                      : 'blue',
                  children: (
                    <div>
                      <div className="font-medium text-gray-800">{log.action}</div>
                      {log.detail && <div className="text-sm text-gray-600 mt-1">{log.detail}</div>}
                      <div className="text-xs text-gray-400 mt-1">
                        {log.operatorName || '系统'} · {formatDateTime(log.timestamp)}
                      </div>
                    </div>
                  ),
                }))}
              />
            </Card>

            {['submitted', 'approving'].includes(selectedRequest.status) && user?.role === 'finance' && (
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Button
                  danger
                  icon={<X className="w-4 h-4" />}
                  onClick={() => handleReject(selectedRequest)}
                >
                  驳回申请
                </Button>
                <Button
                  type="primary"
                  icon={<Check className="w-4 h-4" />}
                  onClick={() => handleApprove(selectedRequest)}
                  style={{ background: '#10b981', borderColor: '#10b981' }}
                >
                  审批通过
                </Button>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default BudgetTransfer;
