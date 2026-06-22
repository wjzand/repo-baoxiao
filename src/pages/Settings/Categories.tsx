import { useState, useEffect, useMemo } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Switch,
  Select,
  message,
  Space,
  Card,
  Tag,
  Popconfirm,
  InputNumber,
  Row,
  Col,
  Empty,
  Tooltip,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  Plus,
  Edit3,
  Trash2,
  ListChecks,
  FileText,
  CheckCircle,
  XCircle,
  RefreshCw,
  Search,
  Filter,
  Briefcase,
  Receipt,
} from 'lucide-react';
import { getExpenseCategories, createCategory, updateCategory } from '../../db/operations';
import { formatDateTime } from '../../utils/date';
import type { ExpenseCategory } from '../../types';

const { Option } = Select;
const { TextArea } = Input;

interface CategoryFormValues {
  name: string;
  code: string;
  requiresInvoice: boolean;
  requiresProject: boolean;
  defaultBudgetAccount: string;
  parentId?: string;
  status: 'active' | 'inactive';
}

const Categories: React.FC = () => {
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [form] = Form.useForm<CategoryFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [keyword, setKeyword] = useState('');

  const loadCategories = async () => {
    setLoading(true);
    try {
      const data = await getExpenseCategories();
      const allData = data.filter((c) => !c.parentId);
      setCategories(allData);
    } catch (error) {
      console.error('Failed to load categories:', error);
      message.error('加载费用类别失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const filteredCategories = useMemo(() => {
    let result = [...categories];

    if (statusFilter !== 'all') {
      result = result.filter((c) => c.status === statusFilter);
    }

    if (keyword) {
      const kw = keyword.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(kw) ||
          c.code.toLowerCase().includes(kw) ||
          c.defaultBudgetAccount.toLowerCase().includes(kw)
      );
    }

    return result;
  }, [categories, statusFilter, keyword]);

  const handleAdd = () => {
    setEditingCategory(null);
    form.resetFields();
    form.setFieldsValue({
      requiresInvoice: true,
      requiresProject: false,
      status: 'active',
    });
    setModalVisible(true);
  };

  const handleEdit = (record: ExpenseCategory) => {
    setEditingCategory(record);
    form.setFieldsValue({
      name: record.name,
      code: record.code,
      requiresInvoice: record.requiresInvoice,
      requiresProject: record.requiresProject,
      defaultBudgetAccount: record.defaultBudgetAccount,
      parentId: record.parentId,
      status: record.status,
    });
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      if (editingCategory) {
        await updateCategory(editingCategory.id, values);
        message.success('修改成功');
      } else {
        await createCategory({
          ...values,
          parentId: undefined,
        });
        message.success('添加成功');
      }

      setModalVisible(false);
      loadCategories();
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

  const handleToggleStatus = async (record: ExpenseCategory) => {
    try {
      const newStatus = record.status === 'active' ? 'inactive' : 'active';
      await updateCategory(record.id, { status: newStatus });
      message.success(`已${newStatus === 'active' ? '启用' : '禁用'}该类别`);
      loadCategories();
    } catch (error) {
      console.error('Toggle status error:', error);
      message.error('操作失败');
    }
  };

  const getStatusTag = (status: string) => {
    if (status === 'active') {
      return <Tag color="success">启用</Tag>;
    }
    return <Tag color="default">禁用</Tag>;
  };

  const columns: ColumnsType<ExpenseCategory> = [
    {
      title: '类别名称',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (text, record) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
            <Receipt className="w-4 h-4 text-blue-600" />
          </div>
          <span className="font-medium text-gray-800">{text}</span>
        </div>
      ),
    },
    {
      title: '类别编码',
      dataIndex: 'code',
      key: 'code',
      width: 120,
      render: (text) => <span className="font-mono text-gray-600">{text}</span>,
    },
    {
      title: '是否需要发票',
      dataIndex: 'requiresInvoice',
      key: 'requiresInvoice',
      width: 120,
      align: 'center',
      render: (value) => (
        <Tag color={value ? 'success' : 'default'} icon={value ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}>
          {value ? '需要' : '不需要'}
        </Tag>
      ),
    },
    {
      title: '是否关联项目',
      dataIndex: 'requiresProject',
      key: 'requiresProject',
      width: 120,
      align: 'center',
      render: (value) => (
        <Tag color={value ? 'blue' : 'default'} icon={value ? <Briefcase className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}>
          {value ? '需要' : '不需要'}
        </Tag>
      ),
    },
    {
      title: '默认预算科目',
      dataIndex: 'defaultBudgetAccount',
      key: 'defaultBudgetAccount',
      width: 180,
      render: (text) => <span className="text-gray-600">{text || '-'}</span>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => getStatusTag(status),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (text) => formatDateTime(text),
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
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
            title={record.status === 'active' ? '确定禁用该类别？' : '确定启用该类别？'}
            description={record.status === 'active' ? '禁用后该类别将无法在报销中选择' : '启用后该类别可在报销中选择'}
            onConfirm={() => handleToggleStatus(record)}
            okText="确认"
            cancelText="取消"
          >
            <Button
              type="text"
              size="small"
              icon={record.status === 'active' ? <XCircle className="w-4 h-4 text-orange-500" /> : <CheckCircle className="w-4 h-4 text-green-500" />}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ListChecks className="w-5 h-5 text-blue-600" />
        <h2 className="text-lg font-semibold text-gray-800">费用类别管理</h2>
      </div>

      <Card className="card">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-gray-500" />
            <span className="font-medium text-gray-700">筛选条件</span>
          </div>
          <div className="flex gap-3">
            <Button
              icon={<RefreshCw className="w-4 h-4" />}
              onClick={loadCategories}
            >
              刷新
            </Button>
            <Button
              type="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={handleAdd}
              className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
            >
              新增类别
            </Button>
          </div>
        </div>

        <Row gutter={[16, 16]} align="bottom" className="mb-4">
          <Col xs={24} sm={12} md={8} lg={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">状态筛选</label>
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: '100%' }}
              size="large"
            >
              <Option value="all">全部</Option>
              <Option value="active">启用</Option>
              <Option value="inactive">禁用</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={10} lg={8}>
            <label className="block text-sm font-medium text-gray-700 mb-1">关键词搜索</label>
            <Input
              placeholder="类别名称、编码或预算科目"
              allowClear
              size="large"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              prefix={<Search className="w-4 h-4 text-gray-400" />}
            />
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={filteredCategories}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1000 }}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
            pageSizeOptions: ['10', '20', '50', '100'],
          }}
          locale={{
            emptyText: (
              <Empty
                description="暂无费用类别"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <span>{editingCategory ? '编辑费用类别' : '新增费用类别'}</span>
          </div>
        }
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        okText={editingCategory ? '保存修改' : '确认添加'}
        cancelText="取消"
        confirmLoading={submitting}
        width={560}
      >
        <Form form={form} layout="vertical" className="mt-4">
          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="类别名称"
                rules={[
                  { required: true, message: '请输入类别名称' },
                  { max: 20, message: '名称最多20个字符' },
                ]}
              >
                <Input size="large" placeholder="请输入类别名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="code"
                label="类别编码"
                rules={[
                  { required: true, message: '请输入类别编码' },
                  { max: 20, message: '编码最多20个字符' },
                  { pattern: /^[a-zA-Z0-9_]+$/, message: '只能包含字母、数字和下划线' },
                ]}
              >
                <Input size="large" placeholder="请输入类别编码" style={{ textTransform: 'lowercase' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="defaultBudgetAccount"
            label="默认预算科目"
            rules={[
              { required: true, message: '请输入默认预算科目' },
              { max: 50, message: '预算科目最多50个字符' },
            ]}
          >
            <Input size="large" placeholder="请输入默认预算科目" />
          </Form.Item>

          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="requiresInvoice"
                label="是否需要发票"
                valuePropName="checked"
                extra="该类别报销是否需要上传发票"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="requiresProject"
                label="是否关联项目"
                valuePropName="checked"
                extra="该类别是否需要关联项目"
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="status"
            label="状态"
            rules={[{ required: true, message: '请选择状态' }]}
          >
            <Select size="large">
              <Option value="active">启用</Option>
              <Option value="inactive">禁用</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Categories;
