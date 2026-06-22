import { useState, useEffect, useMemo } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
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
  InputNumber,
  TreeSelect,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { DataNode } from 'antd/es/tree';
import {
  Plus,
  Edit3,
  Trash2,
  Building2,
  Users,
  RefreshCw,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  User as UserIcon,
  DollarSign,
} from 'lucide-react';
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getAllUsers,
} from '../../db/operations';
import { formatDateTime } from '../../utils/date';
import type { Department, User } from '../../types';

const { Option } = Select;
const { TextArea } = Input;

interface DepartmentFormValues {
  name: string;
  managerId?: string;
  parentId?: string;
  budgetAccount: string;
  status: 'active' | 'inactive';
}

const Departments: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [form] = Form.useForm<DepartmentFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [keyword, setKeyword] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [deptsData, usersData] = await Promise.all([
        getDepartments(),
        getAllUsers(),
      ]);
      setDepartments(deptsData);
      setUsers(usersData.filter(u => u.status === 'active'));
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

  const filteredDepartments = useMemo(() => {
    let result = [...departments];

    if (statusFilter !== 'all') {
      result = result.filter(d => d.status === statusFilter);
    }

    if (keyword) {
      const kw = keyword.toLowerCase();
      result = result.filter(
        (d) =>
          d.name.toLowerCase().includes(kw) ||
          d.budgetAccount.toLowerCase().includes(kw)
      );
    }

    return result;
  }, [departments, statusFilter, keyword]);

  const departmentTreeData = useMemo<DataNode[]>(() => {
    const topLevel = departments.filter(d => !d.parentId);
    
    const buildTree = (deptList: Department[]): DataNode[] => {
      return deptList.map(dept => {
        const children = departments.filter(d => d.parentId === dept.id);
        return {
          title: dept.name,
          value: dept.id,
          key: dept.id,
          children: children.length > 0 ? buildTree(children) : undefined,
        };
      });
    };

    return buildTree(topLevel);
  }, [departments]);

  const getManagerName = (managerId?: string) => {
    const manager = users.find(u => u.id === managerId);
    return manager?.name || '-';
  };

  const getParentDeptName = (parentId?: string) => {
    const parent = departments.find(d => d.id === parentId);
    return parent?.name || '无';
  };

  const handleAdd = () => {
    setEditingDept(null);
    form.resetFields();
    form.setFieldsValue({
      status: 'active',
    });
    setModalVisible(true);
  };

  const handleEdit = (record: Department) => {
    setEditingDept(record);
    form.setFieldsValue({
      name: record.name,
      managerId: record.managerId,
      parentId: record.parentId,
      budgetAccount: record.budgetAccount,
      status: record.status,
    });
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      if (editingDept) {
        if (values.parentId === editingDept.id) {
          message.error('上级部门不能选择自己');
          setSubmitting(false);
          return;
        }
        await updateDepartment(editingDept.id, values);
        message.success('修改成功');
      } else {
        await createDepartment(values);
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
    const hasChildren = departments.some(d => d.parentId === id);
    if (hasChildren) {
      message.error('该部门下有子部门，请先删除子部门');
      return;
    }

    try {
      await deleteDepartment(id);
      message.success('删除成功');
      loadData();
    } catch (error) {
      console.error('Delete error:', error);
      message.error('删除失败');
    }
  };

  const handleToggleStatus = async (record: Department) => {
    try {
      const newStatus = record.status === 'active' ? 'inactive' : 'active';
      await updateDepartment(record.id, { status: newStatus });
      message.success(`已${newStatus === 'active' ? '启用' : '禁用'}该部门`);
      loadData();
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

  const columns: ColumnsType<Department> = [
    {
      title: '部门名称',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      render: (text, record) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
            <Building2 className="w-4 h-4 text-blue-600" />
          </div>
          <span className="font-medium text-gray-800">{text}</span>
        </div>
      ),
    },
    {
      title: '上级部门',
      dataIndex: 'parentId',
      key: 'parentId',
      width: 150,
      render: (parentId) => getParentDeptName(parentId),
    },
    {
      title: '部门经理',
      dataIndex: 'managerId',
      key: 'managerId',
      width: 120,
      render: (managerId) => {
        const name = getManagerName(managerId);
        if (name === '-') {
          return <span className="text-gray-400">未设置</span>;
        }
        return (
          <div className="flex items-center gap-1">
            <UserIcon className="w-3 h-3 text-gray-500" />
            <span>{name}</span>
          </div>
        );
      },
    },
    {
      title: '预算科目',
      dataIndex: 'budgetAccount',
      key: 'budgetAccount',
      width: 180,
      render: (text) => (
        <div className="flex items-center gap-1">
          <DollarSign className="w-3 h-3 text-green-500" />
          <span className="font-mono text-gray-600">{text}</span>
        </div>
      ),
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
            title={record.status === 'active' ? '确定禁用该部门？' : '确定启用该部门？'}
            description={record.status === 'active' ? '禁用后该部门下的用户将无法正常使用' : '启用后该部门恢复正常使用'}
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
          <Popconfirm
            title="确定删除该部门？"
            description="删除后无法恢复，请谨慎操作"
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

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Building2 className="w-5 h-5 text-blue-600" />
        <h2 className="text-lg font-semibold text-gray-800">部门管理</h2>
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
              onClick={loadData}
            >
              刷新
            </Button>
            <Button
              type="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={handleAdd}
              className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
            >
              新增部门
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
              placeholder="部门名称或预算科目"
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
          dataSource={filteredDepartments}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1000 }}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 个部门`,
            pageSizeOptions: ['10', '20', '50', '100'],
          }}
          locale={{
            emptyText: (
              <Empty
                description="暂无部门数据"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" />
            <span>{editingDept ? '编辑部门' : '新增部门'}</span>
          </div>
        }
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        okText={editingDept ? '保存修改' : '确认添加'}
        cancelText="取消"
        confirmLoading={submitting}
        width={560}
      >
        <Form form={form} layout="vertical" className="mt-4">
          <Form.Item
            name="name"
            label="部门名称"
            rules={[
              { required: true, message: '请输入部门名称' },
              { max: 30, message: '部门名称最多30个字符' },
            ]}
          >
            <Input size="large" placeholder="请输入部门名称" />
          </Form.Item>

          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="parentId"
                label="上级部门"
                extra="不选则为顶级部门"
              >
                <TreeSelect
                  size="large"
                  allowClear
                  placeholder="请选择上级部门"
                  treeData={departmentTreeData}
                  showSearch
                  treeDefaultExpandAll
                  dropdownStyle={{ maxHeight: 400, overflow: 'auto' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="managerId"
                label="部门经理"
                extra="请选择部门负责人"
              >
                <Select
                  size="large"
                  allowClear
                  placeholder="请选择部门经理"
                  showSearch
                  optionFilterProp="children"
                >
                  {users
                    .filter((u) => u.role === 'manager' || u.role === 'admin' || u.role === 'executive')
                    .map((user) => (
                      <Option key={user.id} value={user.id}>
                        {user.name}
                      </Option>
                    ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="budgetAccount"
            label="预算科目"
            rules={[
              { required: true, message: '请输入预算科目' },
              { max: 50, message: '预算科目最多50个字符' },
            ]}
          >
            <Input size="large" placeholder="请输入预算科目编码" />
          </Form.Item>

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

export default Departments;
