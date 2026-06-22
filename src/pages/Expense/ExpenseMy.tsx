import { useState, useEffect, useMemo } from 'react';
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
  Popover,
  Tooltip,
} from 'antd';
import {
  Eye,
  Edit,
  Trash2,
  Send,
  Copy,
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
  Plus,
  Paperclip,
  ArrowRight,
  CornerUpRight,
} from 'lucide-react';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import type { Dayjs } from 'dayjs';
import { useAuthStore } from '../../store/authStore';
import { useExpenseStore } from '../../store/expenseStore';
import {
  getAllUsers,
  getExpenseCategories,
  getExpenseReportById,
} from '../../db/operations';
import { formatCurrency, formatFileSize, truncateText } from '../../utils/format';
import { formatDateTime, formatDate, getRemainingHours } from '../../utils/date';
import {
  EXPENSE_STATUS_LABELS,
  EXPENSE_STATUS_COLORS,
  APPROVAL_RESULT_LABELS,
  APPROVAL_RESULT_COLORS,
  USER_ROLE_LABELS,
  ROUTER_PATHS,
  DEFAULT_SYSTEM_CONFIG,
} from '../../utils/constants';
import type {
  ExpenseReportWithDetails,
  ExpenseStatus,
  ApprovalRecord,
  User,
  ExpenseItem,
  Attachment,
  ExpenseCategory,
} from '../../types';

const { RangePicker } = DatePicker;
const { Search: SearchInput } = Input;
const { Option } = Select;

interface StatusFilterOption {
  value: ExpenseStatus | 'all';
  label: string;
  color: string;
}

const statusFilterOptions: StatusFilterOption[] = [
  { value: 'all', label: '全部', color: 'default' },
  { value: 'draft', label: '草稿', color: 'default' },
  { value: 'department_approval', label: '审批中', color: 'processing' },
  { value: 'finance_review', label: '审批中', color: 'processing' },
  { value: 'approved', label: '已通过', color: 'success' },
  { value: 'rejected', label: '已驳回', color: 'error' },
  { value: 'paid', label: '已打款', color: 'success' },
];

const ExpenseMy: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const {
    reports,
    loading,
    filters,
    pagination,
    loadReports,
    loadReport,
    setFilters,
    setPagination,
    deleteReport,
    submitReport,
    clearCurrentReport,
  } = useExpenseStore();

  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ExpenseReportWithDetails | null>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [submitModalVisible, setSubmitModalVisible] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExpenseStatus | 'all'>('all');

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
      loadReports({
        applicantId: user.id,
        status: statusFilter === 'all' ? undefined : statusFilter,
        startDate: dateRange?.[0]?.format('YYYY-MM-DD'),
        endDate: dateRange?.[1]?.format('YYYY-MM-DD'),
        keyword: keyword || undefined,
      });
    }
  }, [user, statusFilter, dateRange, keyword, loadReports]);

  const paginatedReports = useMemo(() => {
    const start = (pagination.current - 1) * pagination.pageSize;
    const end = start + pagination.pageSize;
    return reports.slice(start, end);
  }, [reports, pagination.current, pagination.pageSize]);

  const getUserById = (id: string): User | undefined => {
    return users.find((u) => u.id === id);
  };

  const getCategoryName = (id: string): string => {
    return categories.find((c) => c.id === id)?.name || '-';
  };

  const getStatusTag = (status: ExpenseStatus) => {
    return (
      <Tag color={EXPENSE_STATUS_COLORS[status]}>
        {EXPENSE_STATUS_LABELS[status]}
      </Tag>
    );
  };

  const handleSearch = (value: string) => {
    setKeyword(value);
  };

  const handleStatusChange = (value: ExpenseStatus | 'all') => {
    setStatusFilter(value);
  };

  const handleDateRangeChange = (dates: [Dayjs | null, Dayjs | null] | null) => {
    setDateRange(dates);
  };

  const handleReset = () => {
    setKeyword('');
    setStatusFilter('all');
    setDateRange(null);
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

  const handleEdit = (report: ExpenseReportWithDetails) => {
    navigate(`${ROUTER_PATHS.EXPENSE_APPLY}?id=${report.id}`);
  };

  const handleDelete = (id: string) => {
    setDeletingId(id);
    setDeleteModalVisible(true);
  };

  const confirmDelete = async () => {
    if (!deletingId) return;
    try {
      const success = await deleteReport(deletingId);
      if (success) {
        message.success('删除成功');
        setDeleteModalVisible(false);
        setDeletingId(null);
      } else {
        message.error('删除失败');
      }
    } catch (error) {
      console.error('Delete error:', error);
      message.error('删除失败');
    }
  };

  const handleSubmit = (id: string) => {
    setSubmittingId(id);
    setSubmitModalVisible(true);
  };

  const confirmSubmit = async () => {
    if (!submittingId) return;
    try {
      const success = await submitReport(submittingId);
      if (success) {
        message.success('提交成功，已进入审批流程');
        setSubmitModalVisible(false);
        setSubmittingId(null);
        setDrawerVisible(false);
      } else {
        message.error('提交失败');
      }
    } catch (error) {
      console.error('Submit error:', error);
      message.error('提交失败');
    }
  };

  const handleCopy = (report: ExpenseReportWithDetails) => {
    navigate(`${ROUTER_PATHS.EXPENSE_APPLY}?copyId=${report.id}`);
    message.success('已复制报销单信息');
  };

  const getApproverInfo = (record: ApprovalRecord) => {
    const approver = getUserById(record.approverId);
    return {
      name: approver?.name || '未知',
      role: approver?.role ? USER_ROLE_LABELS[approver.role] : '',
      avatar: approver?.avatar,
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

    approvals.forEach((approval) => {
      const approverInfo = getApproverInfo(approval);
      const isCurrentNode = approval.nodeName === currentNode && status !== 'rejected' && status !== 'paid';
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

  const renderActionButtons = (report: ExpenseReportWithDetails, inDrawer: boolean = false) => {
    const { status } = report;
    const buttonSize = inDrawer ? 'middle' : 'small';

    const buttons = [];

    buttons.push(
      <Tooltip key="view" title="查看详情">
        <Button
          type="text"
          icon={<Eye className="w-4 h-4" />}
          size={buttonSize}
          onClick={() => handleViewDetail(report)}
        />
      </Tooltip>
    );

    if (status === 'draft') {
      buttons.push(
        <Tooltip key="edit" title="编辑">
          <Button
            type="text"
            icon={<Edit className="w-4 h-4" />}
            size={buttonSize}
            onClick={() => handleEdit(report)}
          />
        </Tooltip>
      );
      buttons.push(
        <Tooltip key="submit" title="提交">
          <Button
            type="text"
            icon={<Send className="w-4 h-4" />}
            size={buttonSize}
            onClick={() => handleSubmit(report.id)}
          />
        </Tooltip>
      );
      buttons.push(
        <Tooltip key="delete" title="删除">
          <Button
            type="text"
            danger
            icon={<Trash2 className="w-4 h-4" />}
            size={buttonSize}
            onClick={() => handleDelete(report.id)}
          />
        </Tooltip>
      );
    }

    if (status === 'rejected') {
      buttons.push(
        <Tooltip key="edit" title="修改后重新提交">
          <Button
            type="text"
            icon={<Edit className="w-4 h-4" />}
            size={buttonSize}
            onClick={() => handleEdit(report)}
          />
        </Tooltip>
      );
    }

    buttons.push(
      <Tooltip key="copy" title="复制">
        <Button
          type="text"
          icon={<Copy className="w-4 h-4" />}
          size={buttonSize}
          onClick={() => handleCopy(report)}
        />
      </Tooltip>
    );

    return <Space size={4}>{buttons}</Space>;
  };

  const getApprovalProgressInfo = (report: ExpenseReportWithDetails) => {
    const approvals = report.approvals || [];
    const currentApproval = approvals[approvals.length - 1];
    if (!currentApproval || report.status === 'draft' || report.status === 'rejected') {
      return null;
    }

    const approver = getUserById(currentApproval.approverId);
    const remainingHours = getRemainingHours(currentApproval.createdAt, DEFAULT_SYSTEM_CONFIG.approvalTimeoutHours);
    const isOverdue = remainingHours <= 0;

    return {
      approverName: approver?.name || '未知',
      approverRole: approver?.role ? USER_ROLE_LABELS[approver.role] : '',
      remainingHours: Math.max(0, remainingHours),
      isOverdue,
    };
  };

  const columns: ColumnsType<ExpenseReportWithDetails> = [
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
      title: '报销类型',
      dataIndex: 'categoryName',
      key: 'categoryName',
      width: 120,
    },
    {
      title: '金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 120,
      align: 'right',
      sorter: (a, b) => a.totalAmount - b.totalAmount,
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
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => getStatusTag(status),
    },
    {
      title: '当前审批节点',
      dataIndex: 'currentApprovalNode',
      key: 'currentApprovalNode',
      width: 140,
      render: (node, record) => {
        if (record.status === 'draft') return '-';
        if (record.status === 'rejected') {
          const lastApproval = record.approvals?.[record.approvals.length - 1];
          return (
            <Popover
              content={lastApproval?.opinion || '暂无驳回原因'}
              title="驳回原因"
              trigger="hover"
            >
              <span className="text-red-500 cursor-help">{node}</span>
            </Popover>
          );
        }
        if (record.status === 'paid') return '已完成';
        return node;
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: (_, record) => renderActionButtons(record),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">我的报销</h1>
          <p className="text-gray-500">查看和管理您的所有报销申请</p>
        </div>
        <Button
          type="primary"
          icon={<Plus className="w-4 h-4" />}
          size="large"
          onClick={() => navigate(ROUTER_PATHS.EXPENSE_APPLY)}
          className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 h-11 px-6"
        >
          新建报销
        </Button>
      </div>

      <Card className="card">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-5 h-5 text-gray-500" />
          <h3 className="font-semibold text-gray-800">筛选条件</h3>
        </div>
        <Row gutter={[16, 16]} align="bottom">
          <Col xs={24} sm={12} md={8} lg={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              状态筛选
            </label>
            <Select
              value={statusFilter}
              onChange={handleStatusChange}
              style={{ width: '100%' }}
              size="large"
            >
              {statusFilterOptions.map((option) => (
                <Option key={option.value} value={option.value}>
                  <Tag color={option.color}>{option.label}</Tag>
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8} lg={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              时间范围
            </label>
            <RangePicker
              value={dateRange}
              onChange={handleDateRangeChange}
              style={{ width: '100%' }}
              size="large"
            />
          </Col>
          <Col xs={24} sm={12} md={8} lg={8}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              关键词搜索
            </label>
            <SearchInput
              placeholder="报销单号或描述"
              allowClear
              enterButton={
                <Button type="primary" icon={<Search className="w-4 h-4" />} />
              }
              size="large"
              onSearch={handleSearch}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </Col>
          <Col xs={24} sm={12} md={8} lg={4}>
            <Space>
              <Button
                icon={<RefreshCw className="w-4 h-4" />}
                size="large"
                onClick={handleReset}
              >
                重置
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card className="card">
        <Table
          columns={columns}
          dataSource={paginatedReports}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1000 }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
            pageSizeOptions: ['10', '20', '50', '100'],
            onChange: (page, pageSize) => {
              setPagination({ current: page, pageSize });
            },
          }}
          locale={{
            emptyText: (
              <Empty
                description="暂无报销记录"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </Card>

      <Drawer
        title={
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-blue-600" />
            <span className="font-semibold">报销单详情</span>
            {selectedReport && getStatusTag(selectedReport.status)}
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
              {selectedReport.status === 'draft' && (
                <Button
                  type="primary"
                  icon={<Send className="w-4 h-4" />}
                  onClick={() => handleSubmit(selectedReport.id)}
                >
                  提交审批
                </Button>
              )}
              {(selectedReport.status === 'draft' || selectedReport.status === 'rejected') && (
                <Button
                  icon={<Edit className="w-4 h-4" />}
                  onClick={() => handleEdit(selectedReport)}
                >
                  编辑
                </Button>
              )}
              <Button icon={<Copy className="w-4 h-4" />} onClick={() => handleCopy(selectedReport)}>
                复制
              </Button>
            </Space>
          )
        }
      >
        {selectedReport && (
          <div className="space-y-6">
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
                    <p className="text-red-500 text-xs mt-2">
                      请修改后重新提交，或点击上方"编辑"按钮进行修改
                    </p>
                  </div>
                </div>
              </Card>
            )}

            {(selectedReport.status === 'department_approval' || selectedReport.status === 'finance_review') && (
              <Card className="bg-blue-50 border-blue-200">
                <div className="flex items-start gap-3">
                  <Clock className="w-6 h-6 text-blue-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-blue-700 mb-2">审批进行中</h4>
                    {getApprovalProgressInfo(selectedReport) && (
                      <>
                        <p className="text-blue-600 text-sm">
                          当前审批人：
                          <span className="font-medium">
                            {getApprovalProgressInfo(selectedReport)?.approverName}
                          </span>
                          （{getApprovalProgressInfo(selectedReport)?.approverRole}）
                        </p>
                        <p
                          className={`text-sm mt-1 ${
                            getApprovalProgressInfo(selectedReport)?.isOverdue
                              ? 'text-red-500'
                              : 'text-blue-500'
                          }`}
                        >
                          {getApprovalProgressInfo(selectedReport)?.isOverdue
                            ? '⚠️ 已超过预计审批时间'
                            : `预计剩余时间：${getApprovalProgressInfo(selectedReport)?.remainingHours} 小时`}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {selectedReport.status === 'approved' && (
              <Card className="bg-green-50 border-green-200">
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-6 h-6 text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-700 mb-2">审批已通过</h4>
                    <p className="text-green-600 text-sm">财务正在处理打款，请耐心等待</p>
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
                        支付方式：{selectedReport.paymentMethod}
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
        title="确认删除"
        open={deleteModalVisible}
        onOk={confirmDelete}
        onCancel={() => {
          setDeleteModalVisible(false);
          setDeletingId(null);
        }}
        okText="确认删除"
        cancelText="取消"
        okButtonProps={{ danger: true }}
      >
        <div className="py-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <p className="font-semibold text-gray-800">确定要删除该报销单吗？</p>
              <p className="text-sm text-gray-500">此操作不可撤销</p>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        title="提交审批"
        open={submitModalVisible}
        onOk={confirmSubmit}
        onCancel={() => {
          setSubmitModalVisible(false);
          setSubmittingId(null);
        }}
        okText="确认提交"
        cancelText="取消"
      >
        <div className="py-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <Send className="w-6 h-6 text-blue-500" />
            </div>
            <div>
              <p className="font-semibold text-gray-800">确定要提交该报销单吗？</p>
              <p className="text-sm text-gray-500">提交后将进入审批流程，无法修改</p>
            </div>
          </div>
          <div className="p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-700">
              <Calendar className="w-4 h-4 inline mr-1" />
              预计审批时间：{DEFAULT_SYSTEM_CONFIG.approvalTimeoutHours} 小时
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ExpenseMy;
