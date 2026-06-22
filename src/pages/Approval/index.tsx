import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Table,
  Tag,
  Button,
  Drawer,
  Space,
  Card,
  Row,
  Col,
  Input,
  Select,
  DatePicker,
  message,
  Modal,
  Empty,
  Timeline,
  Avatar,
  Descriptions,
  Divider,
  Tabs,
  Checkbox,
  Form,
  Radio,
  Popconfirm,
} from 'antd';
import {
  Eye,
  Check,
  X,
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  CreditCard,
  User as UserIcon,
  Calendar,
  DollarSign,
  Search,
  Filter,
  RefreshCw,
  Paperclip,
  ArrowRight,
  CornerUpRight,
  Users,
  Send,
  Download,
  AlertTriangle,
  SortAsc,
  SortDesc,
} from 'lucide-react';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import { useAuthStore } from '../../store/authStore';
import { useApprovalStore } from '../../store/approvalStore';
import { useExpenseStore } from '../../store/expenseStore';
import { useAppStore } from '../../store/appStore';
import {
  getAllUsers,
  getExpenseCategories,
  getExpenseReportById,
} from '../../db/operations';
import { formatCurrency, formatFileSize, truncateText } from '../../utils/format';
import { formatDateTime, formatDate, isOverdue } from '../../utils/date';
import {
  EXPENSE_STATUS_LABELS,
  EXPENSE_STATUS_COLORS,
  APPROVAL_RESULT_LABELS,
  APPROVAL_RESULT_COLORS,
  USER_ROLE_LABELS,
  PAYMENT_METHODS,
  DEFAULT_SYSTEM_CONFIG,
} from '../../utils/constants';
import { canConfirmPayment } from '../../utils/auth';
import type {
  ExpenseReportWithDetails,
  ExpenseStatus,
  ApprovalRecord,
  User,
  ExpenseItem,
  Attachment,
  ExpenseCategory,
  ApprovalResult,
} from '../../types';

const { RangePicker } = DatePicker;
const { TextArea } = Input;
const { Option } = Select;
const { TabPane } = Tabs;

interface StatusFilterOption {
  value: ExpenseStatus | 'all';
  label: string;
  color: string;
}

interface ResultFilterOption {
  value: ApprovalResult | 'all';
  label: string;
  color: string;
}

const pendingStatusOptions: StatusFilterOption[] = [
  { value: 'all', label: '全部', color: 'default' },
  { value: 'department_approval', label: '部门审批中', color: 'processing' },
  { value: 'finance_review', label: '财务审核中', color: 'processing' },
  { value: 'approved', label: '等待打款', color: 'success' },
];

const resultFilterOptions: ResultFilterOption[] = [
  { value: 'all', label: '全部', color: 'default' },
  { value: 'approved', label: '已通过', color: 'success' },
  { value: 'rejected', label: '已驳回', color: 'error' },
  { value: 'transferred', label: '已转审', color: 'warning' },
];

const Approval: React.FC = () => {
  const { user } = useAuthStore();
  const { systemConfig } = useAppStore();
  const {
    pendingApprovals,
    approvedHistory,
    loading,
    activeTab,
    loadPendingApprovals,
    loadApprovedHistory,
    setActiveTab,
  } = useApprovalStore();
  const {
    approveReport,
    rejectReport,
    confirmPayment,
    transferApproval,
    loadReport,
    clearCurrentReport,
  } = useExpenseStore();

  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ExpenseReportWithDetails | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [batchModalVisible, setBatchModalVisible] = useState(false);
  const [batchAction, setBatchAction] = useState<'approve' | 'reject'>('approve');
  const [batchForm] = Form.useForm();
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [paymentForm] = Form.useForm();
  const [transferModalVisible, setTransferModalVisible] = useState(false);
  const [transferForm] = Form.useForm();
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [pendingStatusFilter, setPendingStatusFilter] = useState<ExpenseStatus | 'all'>('all');
  const [resultFilter, setResultFilter] = useState<ApprovalResult | 'all'>('all');
  const [approvedDateRange, setApprovedDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [amountSortOrder, setAmountSortOrder] = useState<'ascend' | 'descend' | null>(null);
  const [keyword, setKeyword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const approvalTimeoutHours = systemConfig?.approvalTimeoutHours || DEFAULT_SYSTEM_CONFIG.approvalTimeoutHours;

  useEffect(() => {
    const loadData = async () => {
      try {
        const [userList, catList] = await Promise.all([
          getAllUsers(),
          getExpenseCategories(),
        ]);
        setUsers(userList);
        setCategories(catList);
      } catch (error) {
        console.error('Failed to load data:', error);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    if (user) {
      if (activeTab === 'pending') {
        loadPendingApprovals(user.id, user.role, user.departmentId);
      } else {
        loadApprovedHistory(user.id);
      }
    }
  }, [user, activeTab, loadPendingApprovals, loadApprovedHistory]);

  const refreshData = useCallback(() => {
    if (user) {
      if (activeTab === 'pending') {
        loadPendingApprovals(user.id, user.role, user.departmentId);
      } else {
        loadApprovedHistory(user.id);
      }
    }
  }, [user, activeTab, loadPendingApprovals, loadApprovedHistory]);

  const filteredPendingApprovals = useMemo(() => {
    let result = [...pendingApprovals];

    if (pendingStatusFilter !== 'all') {
      result = result.filter(r => r.status === pendingStatusFilter);
    }

    if (keyword) {
      const kw = keyword.toLowerCase();
      result = result.filter(r =>
        r.reportNo.toLowerCase().includes(kw) ||
        r.applicantName?.toLowerCase().includes(kw) ||
        r.departmentName?.toLowerCase().includes(kw)
      );
    }

    if (amountSortOrder) {
      result.sort((a, b) => {
        const diff = a.totalAmount - b.totalAmount;
        return amountSortOrder === 'ascend' ? diff : -diff;
      });
    }

    return result;
  }, [pendingApprovals, pendingStatusFilter, keyword, amountSortOrder]);

  const filteredApprovedHistory = useMemo(() => {
    let result = [...approvedHistory];

    if (resultFilter !== 'all' && user) {
      result = result.filter(r => {
        const userApproval = r.approvals?.find(a => a.approverId === user.id);
        return userApproval?.result === resultFilter;
      });
    }

    if (approvedDateRange?.[0] && approvedDateRange?.[1]) {
      const start = approvedDateRange[0].format('YYYY-MM-DD');
      const end = approvedDateRange[1].format('YYYY-MM-DD');
      result = result.filter(r => {
        if (!user) return false;
        const userApproval = r.approvals?.find(a => a.approverId === user.id);
        if (!userApproval) return false;
        const approvalDate = userApproval.createdAt.substring(0, 10);
        return approvalDate >= start && approvalDate <= end;
      });
    }

    if (keyword) {
      const kw = keyword.toLowerCase();
      result = result.filter(r =>
        r.reportNo.toLowerCase().includes(kw) ||
        r.applicantName?.toLowerCase().includes(kw) ||
        r.departmentName?.toLowerCase().includes(kw)
      );
    }

    return result;
  }, [approvedHistory, resultFilter, approvedDateRange, keyword, user]);

  const getUserById = (id: string): User | undefined => {
    return users.find(u => u.id === id);
  };

  const getCategoryName = (id: string): string => {
    return categories.find(c => c.id === id)?.name || '-';
  };

  const isReportOverdue = (report: ExpenseReportWithDetails): boolean => {
    if (!report.submittedAt) return false;
    return isOverdue(report.submittedAt, approvalTimeoutHours);
  };

  const getUrgentTag = (urgent: boolean) => {
    return urgent ? (
      <Tag color="red" icon={<AlertTriangle className="w-3 h-3" />}>
        紧急
      </Tag>
    ) : (
      <Tag color="default">普通</Tag>
    );
  };

  const getStatusTag = (status: ExpenseStatus) => {
    return (
      <Tag color={EXPENSE_STATUS_COLORS[status]}>
        {EXPENSE_STATUS_LABELS[status]}
      </Tag>
    );
  };

  const getApprovalResult = (report: ExpenseReportWithDetails): ApprovalResult | undefined => {
    if (!user) return undefined;
    const userApproval = report.approvals?.find(a => a.approverId === user.id);
    return userApproval?.result;
  };

  const getApprovalTime = (report: ExpenseReportWithDetails): string => {
    if (!user) return '-';
    const userApproval = report.approvals?.find(a => a.approverId === user.id);
    return userApproval ? formatDateTime(userApproval.createdAt) : '-';
  };

  const getResultTag = (result?: ApprovalResult) => {
    if (!result) return '-';
    return (
      <Tag color={APPROVAL_RESULT_COLORS[result]}>
        {APPROVAL_RESULT_LABELS[result]}
      </Tag>
    );
  };

  const handleViewDetail = async (report: ExpenseReportWithDetails) => {
    setDetailLoading(true);
    try {
      await loadReport(report.id);
      const detail = await getExpenseReportById(report.id);
      if (detail) {
        setSelectedReport(detail);
        setDrawerVisible(true);
      }
    } catch (error) {
      console.error('Failed to load report detail:', error);
      message.error('加载详情失败');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAmountSort = () => {
    if (!amountSortOrder || amountSortOrder === 'descend') {
      setAmountSortOrder('ascend');
    } else {
      setAmountSortOrder('descend');
    }
  };

  const handleTabChange = (key: string) => {
    setActiveTab(key as 'pending' | 'approved');
    setSelectedRowKeys([]);
    setKeyword('');
    setPendingStatusFilter('all');
    setResultFilter('all');
    setApprovedDateRange(null);
    setAmountSortOrder(null);
  };

  const handleRowSelectChange = (newSelectedRowKeys: React.Key[]) => {
    setSelectedRowKeys(newSelectedRowKeys);
  };

  const handleBatchAction = (action: 'approve' | 'reject') => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择要审批的报销单');
      return;
    }
    setBatchAction(action);
    setBatchModalVisible(true);
    batchForm.resetFields();
  };

  const handleBatchSubmit = async () => {
    if (!user) return;
    try {
      const values = await batchForm.validateFields();
      setSubmitting(true);

      const results = await Promise.allSettled(
        selectedRowKeys.map(key => {
          if (batchAction === 'approve') {
            return approveReport(key as string, user.id, values.opinion);
          } else {
            return rejectReport(key as string, user.id, values.opinion);
          }
        })
      );

      const successCount = results.filter(r => r.status === 'fulfilled').length;
      const failCount = results.length - successCount;

      if (successCount > 0) {
        message.success(`批量${batchAction === 'approve' ? '通过' : '驳回'}成功，共 ${successCount} 条`);
      }
      if (failCount > 0) {
        message.error(`${failCount} 条处理失败，请重试`);
      }

      setBatchModalVisible(false);
      setSelectedRowKeys([]);
      refreshData();
    } catch (error) {
      console.error('Batch action error:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (reportId: string, opinion?: string) => {
    if (!user) return;
    try {
      const success = await approveReport(reportId, user.id, opinion);
      if (success) {
        message.success('审批通过');
        setDrawerVisible(false);
        refreshData();
      } else {
        message.error('审批失败');
      }
    } catch (error) {
      console.error('Approve error:', error);
      message.error('审批失败');
    }
  };

  const handleReject = async (reportId: string, opinion: string) => {
    if (!user) return;
    try {
      const success = await rejectReport(reportId, user.id, opinion);
      if (success) {
        message.success('已驳回');
        setDrawerVisible(false);
        refreshData();
      } else {
        message.error('驳回失败');
      }
    } catch (error) {
      console.error('Reject error:', error);
      message.error('驳回失败');
    }
  };

  const handleTransfer = async (reportId: string, targetUserId: string, opinion?: string) => {
    if (!user) return;
    try {
      const success = await transferApproval(reportId, user.id, targetUserId, opinion);
      if (success) {
        message.success('已转审');
        setTransferModalVisible(false);
        setDrawerVisible(false);
        refreshData();
      } else {
        message.error('转审失败');
      }
    } catch (error) {
      console.error('Transfer error:', error);
      message.error('转审失败');
    }
  };

  const handleConfirmPayment = async (reportId: string) => {
    try {
      const values = await paymentForm.validateFields();
      setSubmitting(true);
      const success = await confirmPayment(
        reportId,
        values.paymentMethod,
        values.transactionNo
      );
      if (success) {
        message.success('打款确认成功');
        setPaymentModalVisible(false);
        setDrawerVisible(false);
        refreshData();
      } else {
        message.error('打款确认失败');
      }
    } catch (error) {
      console.error('Payment error:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const openPaymentModal = () => {
    paymentForm.setFieldsValue({
      paidAt: formatDate(new Date().toISOString()),
    });
    setPaymentModalVisible(true);
  };

  const openTransferModal = () => {
    transferForm.resetFields();
    setTransferModalVisible(true);
  };

  const getApproverInfo = (record: ApprovalRecord) => {
    const approver = getUserById(record.approverId);
    const transferredTo = record.transferredToId ? getUserById(record.transferredToId) : null;
    return {
      name: approver?.name || '未知',
      role: approver?.role ? USER_ROLE_LABELS[approver.role] : '',
      avatar: approver?.avatar,
      transferredToName: transferredTo?.name,
      transferredToRole: transferredTo?.role ? USER_ROLE_LABELS[transferredTo.role] : '',
    };
  };

  const getApprovalNodeIcon = (result: ApprovalRecord['result']) => {
    switch (result) {
      case 'approved':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'rejected':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'transferred':
        return <CornerUpRight className="w-5 h-5 text-orange-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const renderApprovalTimeline = (approvals: ApprovalRecord[], currentNode: string, status: ExpenseStatus) => {
    const timelineItems = [];

    timelineItems.push({
      color: 'blue',
      dot: <UserIcon className="w-5 h-5 text-blue-500" />,
      children: (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold text-gray-800">提交申请</span>
            <Tag color="blue">申请人</Tag>
          </div>
          <p className="text-sm text-gray-600">报销单已提交</p>
        </div>
      ),
    });

    approvals.forEach((approval, index) => {
      const approverInfo = getApproverInfo(approval);
      const isCurrentNode = approval.nodeName === currentNode && 
        status !== 'rejected' && status !== 'paid' && 
        index === approvals.length - 1;
      
      timelineItems.push({
        color: approval.result === 'approved' ? 'green' : approval.result === 'rejected' ? 'red' : 'orange',
        dot: getApprovalNodeIcon(approval.result),
        children: (
          <div className={`mb-4 ${isCurrentNode ? 'bg-blue-50 p-3 rounded-lg -ml-3 -mr-3' : ''}`}>
            <div className="flex items-center gap-2 mb-1">
              <Avatar size="small" src={approverInfo.avatar}>
                {approverInfo.name.charAt(0)}
              </Avatar>
              <span className="font-semibold text-gray-800">{approverInfo.name}</span>
              <Tag color={APPROVAL_RESULT_COLORS[approval.result]}>
                {APPROVAL_RESULT_LABELS[approval.result]}
              </Tag>
              {isCurrentNode && <Tag color="processing">当前节点</Tag>}
            </div>
            <p className="text-sm text-gray-500 mb-1">
              {approverInfo.role} · {approval.nodeName}
            </p>
            {approval.result === 'transferred' && approverInfo.transferredToName && (
              <p className="text-sm text-orange-600 mb-1">
                转审给：{approverInfo.transferredToName}（{approverInfo.transferredToRole}）
              </p>
            )}
            {approval.opinion && (
              <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded mt-2">
                {approval.opinion}
              </p>
            )}
            <p className="text-xs text-gray-400 mt-2">
              {formatDateTime(approval.createdAt)}
            </p>
          </div>
        ),
      });
    });

    if (status === 'approved' || status === 'paid') {
      timelineItems.push({
        color: 'green',
        dot: <CreditCard className="w-5 h-5 text-green-500" />,
        children: (
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-semibold text-gray-800">
                {status === 'paid' ? '已打款' : '等待打款'}
              </span>
              <Tag color="success">{status === 'paid' ? '已完成' : '进行中'}</Tag>
            </div>
            <p className="text-sm text-gray-600">
              {status === 'paid' ? '报销款项已支付' : '财务正在处理打款'}
            </p>
          </div>
        ),
      });
    }

    return <Timeline items={timelineItems} />;
  };

  const renderExpenseItems = (items: ExpenseItem[]) => {
    const columns: ColumnsType<ExpenseItem> = [
      {
        title: '费用类别',
        dataIndex: 'categoryId',
        key: 'categoryId',
        render: (id) => getCategoryName(id),
      },
      {
        title: '金额',
        dataIndex: 'amount',
        key: 'amount',
        align: 'right',
        render: (amount) => <span className="font-mono">{formatCurrency(amount)}</span>,
      },
      {
        title: '备注',
        dataIndex: 'remark',
        key: 'remark',
        render: (text) => text || '-',
      },
    ];

    return (
      <Table
        columns={columns}
        dataSource={items}
        rowKey="id"
        pagination={false}
        size="small"
      />
    );
  };

  const renderAttachments = (attachments: Attachment[]) => {
    if (!attachments || attachments.length === 0) {
      return <Empty description="暂无附件" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
    }

    return (
      <Row gutter={[16, 16]}>
        {attachments.map((att) => (
          <Col xs={24} sm={12} md={8} key={att.id}>
            <Card
              size="small"
              className="h-full hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => message.info('预览功能开发中')}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                  <Paperclip className="w-5 h-5 text-blue-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {att.fileName}
                  </p>
                  <p className="text-xs text-gray-500">{formatFileSize(att.fileSize)}</p>
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };

  const canShowApproveButton = (report: ExpenseReportWithDetails): boolean => {
    if (!user) return false;
    if (report.status === 'approved') return false;
    if (report.status === 'rejected' || report.status === 'paid') return false;
    return true;
  };

  const canShowPaymentButton = (report: ExpenseReportWithDetails): boolean => {
    if (!user) return false;
    if (!canConfirmPayment(user.role)) return false;
    return report.status === 'approved';
  };

  const pendingColumns: ColumnsType<ExpenseReportWithDetails> = [
    {
      title: '报销单号',
      dataIndex: 'reportNo',
      key: 'reportNo',
      width: 160,
      fixed: 'left',
      render: (text, record) => (
        <Button
          type="link"
          className="p-0 h-auto font-mono"
          onClick={() => handleViewDetail(record)}
        >
          {text}
        </Button>
      ),
    },
    {
      title: '申请人',
      dataIndex: 'applicantName',
      key: 'applicantName',
      width: 100,
    },
    {
      title: '所属部门',
      dataIndex: 'departmentName',
      key: 'departmentName',
      width: 120,
    },
    {
      title: '报销类型',
      dataIndex: 'categoryName',
      key: 'categoryName',
      width: 100,
    },
    {
      title: '金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 130,
      align: 'right',
      sorter: true,
      sortOrder: amountSortOrder,
      render: (amount, record) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="text"
            size="small"
            icon={amountSortOrder === 'ascend' ? <SortAsc className="w-3 h-3" /> : <SortDesc className="w-3 h-3" />}
            onClick={handleAmountSort}
            className="p-0 h-auto"
          />
          <span className="font-semibold font-mono">{formatCurrency(amount)}</span>
          {record.totalAmount > 2000 && <Tag color="gold">大额</Tag>}
        </div>
      ),
    },
    {
      title: '提交时间',
      dataIndex: 'submittedAt',
      key: 'submittedAt',
      width: 170,
      render: (_, record) => formatDateTime(record.submittedAt || record.createdAt),
    },
    {
      title: '紧急程度',
      dataIndex: 'urgent',
      key: 'urgent',
      width: 100,
      render: (urgent) => getUrgentTag(urgent),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status, record) => {
        const isOverdue = isReportOverdue(record);
        return (
          <Space>
            {getStatusTag(status)}
            {isOverdue && <Tag color="red">已超时</Tag>}
          </Space>
        );
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <Space size={4}>
          <Button
            type="text"
            icon={<Eye className="w-4 h-4" />}
            size="small"
            onClick={() => handleViewDetail(record)}
          />
          {canShowApproveButton(record) && (
            <>
              <Popconfirm
                title="确认通过该报销单？"
                onConfirm={() => handleApprove(record.id)}
                okText="确认"
                cancelText="取消"
              >
                <Button
                  type="text"
                  icon={<Check className="w-4 h-4 text-green-500" />}
                  size="small"
                />
              </Popconfirm>
              <Button
                type="text"
                icon={<X className="w-4 h-4 text-red-500" />}
                size="small"
                onClick={() => {
                  Modal.confirm({
                    title: '驳回报销单',
                    content: (
                      <div>
                        <p className="mb-2">请填写驳回原因：</p>
                        <TextArea
                          id="rejectReason"
                          rows={3}
                          placeholder="请输入驳回原因"
                        />
                      </div>
                    ),
                    okText: '确认驳回',
                    cancelText: '取消',
                    okButtonProps: { danger: true },
                    onOk: () => {
                      const reason = (document.getElementById('rejectReason') as HTMLTextAreaElement)?.value;
                      if (!reason?.trim()) {
                        message.error('请填写驳回原因');
                        return Promise.reject();
                      }
                      return handleReject(record.id, reason);
                    },
                  });
                }}
              />
            </>
          )}
          {canShowPaymentButton(record) && (
            <Button
              type="text"
              icon={<CreditCard className="w-4 h-4 text-purple-500" />}
              size="small"
              onClick={() => {
                handleViewDetail(record);
                setTimeout(openPaymentModal, 300);
              }}
            />
          )}
        </Space>
      ),
    },
  ];

  const approvedColumns: ColumnsType<ExpenseReportWithDetails> = [
    {
      title: '报销单号',
      dataIndex: 'reportNo',
      key: 'reportNo',
      width: 160,
      fixed: 'left',
      render: (text, record) => (
        <Button
          type="link"
          className="p-0 h-auto font-mono"
          onClick={() => handleViewDetail(record)}
        >
          {text}
        </Button>
      ),
    },
    {
      title: '申请人',
      dataIndex: 'applicantName',
      key: 'applicantName',
      width: 100,
    },
    {
      title: '所属部门',
      dataIndex: 'departmentName',
      key: 'departmentName',
      width: 120,
    },
    {
      title: '报销类型',
      dataIndex: 'categoryName',
      key: 'categoryName',
      width: 100,
    },
    {
      title: '金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      align: 'right',
      render: (amount) => (
        <span className="font-semibold font-mono">{formatCurrency(amount)}</span>
      ),
    },
    {
      title: '提交时间',
      dataIndex: 'submittedAt',
      key: 'submittedAt',
      width: 170,
      render: (_, record) => formatDateTime(record.submittedAt || record.createdAt),
    },
    {
      title: '审批结果',
      key: 'result',
      width: 100,
      render: (_, record) => getResultTag(getApprovalResult(record)),
    },
    {
      title: '审批时间',
      key: 'approvalTime',
      width: 170,
      render: (_, record) => getApprovalTime(record),
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="text"
          icon={<Eye className="w-4 h-4" />}
          size="small"
          onClick={() => handleViewDetail(record)}
        />
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: handleRowSelectChange,
    getCheckboxProps: (record: ExpenseReportWithDetails) => ({
      disabled: !canShowApproveButton(record),
    }),
  };

  const getRowClassName = (record: ExpenseReportWithDetails) => {
    if (activeTab === 'pending' && isReportOverdue(record)) {
      return 'overdue-row';
    }
    return '';
  };

  return (
    <div className="space-y-6">
      <style>{`
        .overdue-row {
          background-color: #fef2f2 !important;
          border: 2px solid #ef4444 !important;
        }
        .overdue-row:hover > td {
          background-color: #fee2e2 !important;
        }
      `}</style>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">审批中心</h1>
          <p className="text-gray-500">处理待审批报销单，查看审批历史记录</p>
        </div>
        <Button
          icon={<RefreshCw className="w-4 h-4" />}
          size="large"
          onClick={refreshData}
        >
          刷新
        </Button>
      </div>

      <Card className="card">
        <Tabs
          activeKey={activeTab}
          onChange={handleTabChange}
          items={[
            {
              key: 'pending',
              label: (
                <span>
                  待审批
                  {pendingApprovals.length > 0 && (
                    <Tag color="red" className="ml-2">
                      {pendingApprovals.length}
                    </Tag>
                  )}
                </span>
              ),
            },
            {
              key: 'approved',
              label: '已审批',
            },
          ]}
        />

        {activeTab === 'pending' && (
          <>
            <div className="flex items-center gap-2 mb-4 mt-4">
              <Filter className="w-5 h-5 text-gray-500" />
              <h3 className="font-semibold text-gray-800">筛选条件</h3>
            </div>
            <Row gutter={[16, 16]} align="bottom" className="mb-4">
              <Col xs={24} sm={12} md={6}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  状态筛选
                </label>
                <Select
                  value={pendingStatusFilter}
                  onChange={setPendingStatusFilter}
                  style={{ width: '100%' }}
                  size="large"
                >
                  {pendingStatusOptions.map((option) => (
                    <Option key={option.value} value={option.value}>
                      <Tag color={option.color}>{option.label}</Tag>
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={24} sm={12} md={10}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  关键词搜索
                </label>
                <Input
                  placeholder="报销单号、申请人或部门"
                  allowClear
                  size="large"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  prefix={<Search className="w-4 h-4 text-gray-400" />}
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Space>
                  <Button
                    type="primary"
                    icon={<Check className="w-4 h-4" />}
                    size="large"
                    disabled={selectedRowKeys.length === 0}
                    onClick={() => handleBatchAction('approve')}
                  >
                    批量通过 ({selectedRowKeys.length})
                  </Button>
                  <Button
                    danger
                    icon={<X className="w-4 h-4" />}
                    size="large"
                    disabled={selectedRowKeys.length === 0}
                    onClick={() => handleBatchAction('reject')}
                  >
                    批量驳回 ({selectedRowKeys.length})
                  </Button>
                </Space>
              </Col>
            </Row>

            {selectedRowKeys.length > 0 && (
              <div className="mb-4 p-3 bg-blue-50 rounded-lg flex items-center justify-between">
                <span className="text-blue-700">
                  已选择 <span className="font-semibold">{selectedRowKeys.length}</span> 条记录
                </span>
                <Button type="link" onClick={() => setSelectedRowKeys([])}>
                  取消选择
                </Button>
              </div>
            )}

            <Table
              columns={pendingColumns}
              dataSource={filteredPendingApprovals}
              rowKey="id"
              loading={loading}
              scroll={{ x: 1100 }}
              rowSelection={rowSelection}
              rowClassName={getRowClassName}
              pagination={{
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`,
                pageSizeOptions: ['10', '20', '50', '100'],
              }}
              locale={{
                emptyText: (
                  <Empty
                    description="暂无待审批报销单"
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                ),
              }}
            />
          </>
        )}

        {activeTab === 'approved' && (
          <>
            <div className="flex items-center gap-2 mb-4 mt-4">
              <Filter className="w-5 h-5 text-gray-500" />
              <h3 className="font-semibold text-gray-800">筛选条件</h3>
            </div>
            <Row gutter={[16, 16]} align="bottom" className="mb-4">
              <Col xs={24} sm={12} md={6}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  审批结果
                </label>
                <Select
                  value={resultFilter}
                  onChange={setResultFilter}
                  style={{ width: '100%' }}
                  size="large"
                >
                  {resultFilterOptions.map((option) => (
                    <Option key={option.value} value={option.value}>
                      <Tag color={option.color}>{option.label}</Tag>
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  审批时间范围
                </label>
                <RangePicker
                  value={approvedDateRange}
                  onChange={setApprovedDateRange}
                  style={{ width: '100%' }}
                  size="large"
                />
              </Col>
              <Col xs={24} sm={12} md={8}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  关键词搜索
                </label>
                <Input
                  placeholder="报销单号、申请人或部门"
                  allowClear
                  size="large"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  prefix={<Search className="w-4 h-4 text-gray-400" />}
                />
              </Col>
              <Col xs={24} sm={12} md={4}>
                <Space>
                  <Button
                    icon={<RefreshCw className="w-4 h-4" />}
                    size="large"
                    onClick={() => {
                      setResultFilter('all');
                      setApprovedDateRange(null);
                      setKeyword('');
                    }}
                  >
                    重置
                  </Button>
                </Space>
              </Col>
            </Row>

            <Table
              columns={approvedColumns}
              dataSource={filteredApprovedHistory}
              rowKey="id"
              loading={loading}
              scroll={{ x: 1050 }}
              rowClassName={getRowClassName}
              pagination={{
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`,
                pageSizeOptions: ['10', '20', '50', '100'],
              }}
              locale={{
                emptyText: (
                  <Empty
                    description="暂无已审批记录"
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                ),
              }}
            />
          </>
        )}
      </Card>

      <Drawer
        title={
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-blue-600" />
            <span className="font-semibold">报销单详情</span>
            {selectedReport && getStatusTag(selectedReport.status)}
            {selectedReport && isReportOverdue(selectedReport) && (
              <Tag color="red" icon={<AlertTriangle className="w-3 h-3" />}>
                已超时
              </Tag>
            )}
          </div>
        }
        placement="right"
        width={800}
        open={drawerVisible}
        onClose={() => {
          setDrawerVisible(false);
          clearCurrentReport();
          setSelectedReport(null);
        }}
        loading={detailLoading}
        extra={
          selectedReport && (
            <Space>
              {canShowApproveButton(selectedReport) && (
                <>
                  <Button
                    type="primary"
                    icon={<Check className="w-4 h-4" />}
                    onClick={() => {
                      Modal.confirm({
                        title: '确认通过该报销单？',
                        content: (
                          <div>
                            <p className="mb-2">审批意见（可选）：</p>
                            <TextArea
                              id="approveOpinion"
                              rows={3}
                              placeholder="请输入审批意见"
                            />
                          </div>
                        ),
                        okText: '确认通过',
                        cancelText: '取消',
                        onOk: () => {
                          const opinion = (document.getElementById('approveOpinion') as HTMLTextAreaElement)?.value;
                          return handleApprove(selectedReport.id, opinion);
                        },
                      });
                    }}
                  >
                    通过
                  </Button>
                  <Button
                    danger
                    icon={<X className="w-4 h-4" />}
                    onClick={() => {
                      Modal.confirm({
                        title: '驳回报销单',
                        content: (
                          <div>
                            <p className="mb-2">请填写驳回原因：</p>
                            <TextArea
                              id="rejectReason"
                              rows={3}
                              placeholder="请输入驳回原因（必填）"
                            />
                          </div>
                        ),
                        okText: '确认驳回',
                        cancelText: '取消',
                        okButtonProps: { danger: true },
                        onOk: () => {
                          const reason = (document.getElementById('rejectReason') as HTMLTextAreaElement)?.value;
                          if (!reason?.trim()) {
                            message.error('请填写驳回原因');
                            return Promise.reject();
                          }
                          return handleReject(selectedReport.id, reason);
                        },
                      });
                    }}
                  >
                    驳回
                  </Button>
                  <Button
                    icon={<Users className="w-4 h-4" />}
                    onClick={openTransferModal}
                  >
                    转审
                  </Button>
                </>
              )}
              {canShowPaymentButton(selectedReport) && (
                <Button
                  type="primary"
                  icon={<CreditCard className="w-4 h-4" />}
                  onClick={openPaymentModal}
                  className="bg-purple-600 hover:bg-purple-700"
                >
                  确认打款
                </Button>
              )}
            </Space>
          )
        }
      >
        {selectedReport && (
          <div className="space-y-6">
            {isReportOverdue(selectedReport) && (
              <Card className="bg-red-50 border-red-200">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-red-700 mb-2">该报销单已超时</h4>
                    <p className="text-red-600 text-sm">
                      提交时间已超过 {approvalTimeoutHours} 小时未处理，请尽快审批
                    </p>
                  </div>
                </div>
              </Card>
            )}

            {selectedReport.status === 'approved' && canShowPaymentButton(selectedReport) && (
              <Card className="bg-purple-50 border-purple-200">
                <div className="flex items-start gap-3">
                  <CreditCard className="w-6 h-6 text-purple-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-purple-700 mb-2">等待打款</h4>
                    <p className="text-purple-600 text-sm">
                      该报销单已通过审批，请确认打款
                    </p>
                  </div>
                </div>
              </Card>
            )}

            {selectedReport.status === 'rejected' && (
              <Card className="bg-red-50 border-red-200">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-red-700 mb-2">报销已被驳回</h4>
                    <p className="text-red-600 text-sm">
                      驳回原因：
                      {selectedReport.approvals?.[selectedReport.approvals.length - 1]?.opinion || '暂无原因'}
                    </p>
                  </div>
                </div>
              </Card>
            )}

            {selectedReport.status === 'paid' && (
              <Card className="bg-green-50 border-green-200">
                <div className="flex items-start gap-3">
                  <CreditCard className="w-6 h-6 text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-700 mb-2">已打款</h4>
                    <p className="text-green-600 text-sm">
                      打款时间：{formatDateTime(selectedReport.paidAt)}
                    </p>
                    {selectedReport.paymentMethod && (
                      <p className="text-green-600 text-sm">
                        支付方式：{PAYMENT_METHODS.find(m => m.value === selectedReport.paymentMethod)?.label || selectedReport.paymentMethod}
                      </p>
                    )}
                    {selectedReport.transactionNo && (
                      <p className="text-green-600 text-sm">
                        交易凭证：{selectedReport.transactionNo}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            )}

            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                基本信息
              </h3>
              <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                <Descriptions.Item label="报销单号">
                  <span className="font-mono">{selectedReport.reportNo}</span>
                </Descriptions.Item>
                <Descriptions.Item label="报销类型">
                  {selectedReport.categoryName}
                </Descriptions.Item>
                <Descriptions.Item label="申请部门">
                  {selectedReport.departmentName}
                </Descriptions.Item>
                <Descriptions.Item label="申请人">
                  {selectedReport.applicantName}
                </Descriptions.Item>
                <Descriptions.Item label="费用日期">
                  {formatDate(selectedReport.expenseDate)}
                </Descriptions.Item>
                <Descriptions.Item label="申请金额">
                  <span className="font-bold text-blue-600 font-mono">
                    {formatCurrency(selectedReport.totalAmount)}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label="紧急程度">
                  {getUrgentTag(selectedReport.urgent)}
                </Descriptions.Item>
                <Descriptions.Item label="当前状态">
                  {getStatusTag(selectedReport.status)}
                </Descriptions.Item>
                {selectedReport.projectId && (
                  <Descriptions.Item label="所属项目" span={2}>
                    {selectedReport.projectId}
                  </Descriptions.Item>
                )}
                <Descriptions.Item label="费用描述" span={2}>
                  {selectedReport.description}
                </Descriptions.Item>
                {selectedReport.entertainmentGuests && (
                  <Descriptions.Item label="招待对象">
                    {selectedReport.entertainmentGuests}
                  </Descriptions.Item>
                )}
                {selectedReport.entertainmentHeadcount && (
                  <Descriptions.Item label="招待人数">
                    {selectedReport.entertainmentHeadcount} 人
                  </Descriptions.Item>
                )}
                {selectedReport.travelOrigin && (
                  <Descriptions.Item label="出发地">
                    {selectedReport.travelOrigin}
                  </Descriptions.Item>
                )}
                {selectedReport.travelDestination && (
                  <Descriptions.Item label="目的地">
                    {selectedReport.travelDestination}
                  </Descriptions.Item>
                )}
                <Descriptions.Item label="创建时间">
                  {formatDateTime(selectedReport.createdAt)}
                </Descriptions.Item>
                <Descriptions.Item label="提交时间">
                  {formatDateTime(selectedReport.submittedAt)}
                </Descriptions.Item>
              </Descriptions>
            </div>

            <Divider />

            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-purple-600" />
                费用明细
              </h3>
              {renderExpenseItems(selectedReport.items || [])}
              <div className="flex justify-end mt-4">
                <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                  <span className="text-gray-600">合计金额：</span>
                  <span className="text-2xl font-bold text-blue-600 font-mono">
                    {formatCurrency(selectedReport.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            <Divider />

            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <ArrowRight className="w-5 h-5 text-cyan-600" />
                审批流程
              </h3>
              <Card className="bg-gray-50">
                {renderApprovalTimeline(
                  selectedReport.approvals || [],
                  selectedReport.currentApprovalNode,
                  selectedReport.status
                )}
              </Card>
            </div>

            <Divider />

            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Paperclip className="w-5 h-5 text-orange-600" />
                附件资料
              </h3>
              {renderAttachments(selectedReport.attachments || [])}
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        title={
          <div className="flex items-center gap-2">
            {batchAction === 'approve' ? (
              <Check className="w-5 h-5 text-green-500" />
            ) : (
              <X className="w-5 h-5 text-red-500" />
            )}
            <span>批量{batchAction === 'approve' ? '通过' : '驳回'}</span>
          </div>
        }
        open={batchModalVisible}
        onOk={handleBatchSubmit}
        onCancel={() => setBatchModalVisible(false)}
        okText={`确认${batchAction === 'approve' ? '通过' : '驳回'}`}
        cancelText="取消"
        okButtonProps={{ danger: batchAction === 'reject' }}
        confirmLoading={submitting}
      >
        <div className="py-4">
          <p className="text-gray-700 mb-4">
            确定要{batchAction === 'approve' ? '通过' : '驳回'}选中的{' '}
            <span className="font-semibold text-blue-600">{selectedRowKeys.length}</span>{' '}
            条报销单吗？
          </p>
          <Form form={batchForm} layout="vertical">
            <Form.Item
              name="opinion"
              label={batchAction === 'approve' ? '审批意见（可选）' : '驳回原因（必填）'}
              rules={batchAction === 'reject' ? [{ required: true, message: '请填写驳回原因' }] : []}
            >
              <TextArea
                rows={4}
                placeholder={batchAction === 'approve' ? '请输入审批意见' : '请输入驳回原因'}
              />
            </Form.Item>
          </Form>
        </div>
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-purple-500" />
            <span>确认打款</span>
          </div>
        }
        open={paymentModalVisible}
        onOk={() => selectedReport && handleConfirmPayment(selectedReport.id)}
        onCancel={() => setPaymentModalVisible(false)}
        okText="确认打款"
        cancelText="取消"
        confirmLoading={submitting}
        okButtonProps={{ className: 'bg-purple-600 hover:bg-purple-700' }}
      >
        <div className="py-4">
          {selectedReport && (
            <div className="mb-4 p-4 bg-gray-50 rounded-lg">
              <Row gutter={16}>
                <Col span={12}>
                  <p className="text-sm text-gray-500">报销单号</p>
                  <p className="font-mono font-semibold">{selectedReport.reportNo}</p>
                </Col>
                <Col span={12}>
                  <p className="text-sm text-gray-500">打款金额</p>
                  <p className="text-xl font-bold text-blue-600 font-mono">
                    {formatCurrency(selectedReport.totalAmount)}
                  </p>
                </Col>
              </Row>
            </div>
          )}
          <Form form={paymentForm} layout="vertical">
            <Form.Item
              name="paidAt"
              label="打款时间"
              rules={[{ required: true, message: '请选择打款时间' }]}
            >
              <DatePicker
                style={{ width: '100%' }}
                showTime
                defaultValue={null}
              />
            </Form.Item>
            <Form.Item
              name="paymentMethod"
              label="打款方式"
              rules={[{ required: true, message: '请选择打款方式' }]}
            >
              <Select placeholder="请选择打款方式">
                {PAYMENT_METHODS.map((method) => (
                  <Option key={method.value} value={method.value}>
                    {method.label}
                  </Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item
              name="transactionNo"
              label="交易流水号"
              rules={[{ required: true, message: '请输入交易流水号' }]}
            >
              <Input placeholder="请输入交易流水号" />
            </Form.Item>
          </Form>
        </div>
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-orange-500" />
            <span>转审</span>
          </div>
        }
        open={transferModalVisible}
        onOk={async () => {
          if (!selectedReport) return;
          try {
            const values = await transferForm.validateFields();
            handleTransfer(selectedReport.id, values.targetUserId, values.opinion);
          } catch (error) {
            console.error('Transfer validate error:', error);
          }
        }}
        onCancel={() => setTransferModalVisible(false)}
        okText="确认转审"
        cancelText="取消"
      >
        <div className="py-4">
          <p className="text-gray-700 mb-4">
            将该报销单转交给其他审批人处理
          </p>
          <Form form={transferForm} layout="vertical">
            <Form.Item
              name="targetUserId"
              label="选择接收人"
              rules={[{ required: true, message: '请选择接收人' }]}
            >
              <Select
                placeholder="请选择转审接收人"
                showSearch
                optionFilterProp="children"
                filterOption={(input, option) =>
                  (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
                }
              >
                {users
                  .filter(u => u.status === 'active' && u.id !== user?.id)
                  .map((u) => (
                    <Option key={u.id} value={u.id} label={u.name}>
                      <div className="flex items-center gap-2">
                        <Avatar size="small" src={u.avatar}>
                          {u.name.charAt(0)}
                        </Avatar>
                        <span>{u.name}</span>
                        <Tag color="blue" className="ml-auto">
                          {USER_ROLE_LABELS[u.role]}
                        </Tag>
                      </div>
                    </Option>
                  ))}
              </Select>
            </Form.Item>
            <Form.Item
              name="opinion"
              label="转审说明（可选）"
            >
              <TextArea
                rows={3}
                placeholder="请输入转审说明"
              />
            </Form.Item>
          </Form>
        </div>
      </Modal>
    </div>
  );
};

export default Approval;
