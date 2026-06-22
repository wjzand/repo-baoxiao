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
  Avatar,
  InputNumber,
  Divider,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  Plus,
  Edit3,
  Trash2,
  Users,
  RefreshCw,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Mail,
  Phone,
  User,
  Building2,
  Shield,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  getAllUsers,
  getDepartments,
  createUser,
  updateUser,
  deleteUser,
  resetUserPassword,
} from '../../db/operations';
import { formatDateTime } from '../../utils/date';
import { USER_ROLE_LABELS, USER_ROLE_COLORS } from '../../utils/constants';
import type { User as UserType, Department, UserRole } from '../../types';

const { Option } = Select;

interface UserFormValues {
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  departmentId: string;
  status: 'active' | 'inactive';
  password?: string;
}

interface PasswordModalProps {
  visible: boolean;
  userId: string;
  userName: string;
  onCancel: () => void;
  onSuccess: () => void;
}

const PasswordModal: React.FC<PasswordModalProps> = ({ visible, userId, userName, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      await resetUserPassword(userId, values.password);
      message.success('密码重置成功');
      form.resetFields();
      onSuccess();
      onCancel();
    } catch (error) {
      console.error('Reset password error:', error);
      if ((error as { errorFields?: unknown[] }).errorFields) {
        return;
      }
      message.error('重置失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-blue-600" />
          <span>重置密码 - {userName}</span>
        </div>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={onCancel}
      okText="确认重置"
      cancelText="取消"
      confirmLoading={loading}
      width={480}
    >
      <Form form={form} layout="vertical" className="mt-4">
        <Form.Item
          name="password"
          label="新密码"
          rules={[
            { required: true, message: '请输入新密码' },
            { min: 6, message: '密码至少6位字符' },
            { max: 20, message: '密码最多20位字符' },
          ]}
        >
          <Input.Password
            size="large"
            placeholder="请输入新密码"
            iconRender={(visible) => (visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />)}
          />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="确认密码"
          dependencies={['password']}
          rules={[
            { required: true, message: '请再次输入密码' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('password') === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error('两次输入的密码不一致'));
              },
            }),
          ]}
        >
          <Input.Password
            size="large"
            placeholder="请再次输入密码"
            iconRender={(visible) => (visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />)}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<UserType[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<UserType | null>(null);
  const [form] = Form.useForm<UserFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [keyword, setKeyword] = useState('');
  const [passwordModal, setPasswordModal] = useState<{ visible: boolean; userId: string; userName: string }>({
    visible: false,
    userId: '',
    userName: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [usersData, deptsData] = await Promise.all([
        getAllUsers(),
        getDepartments(),
      ]);
      setUsers(usersData);
      setDepartments(deptsData);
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

  const filteredUsers = useMemo(() => {
    let result = [...users];

    if (statusFilter !== 'all') {
      result = result.filter((u) => u.status === statusFilter);
    }

    if (roleFilter !== 'all') {
      result = result.filter((u) => u.role === roleFilter);
    }

    if (departmentFilter !== 'all') {
      result = result.filter((u) => u.departmentId === departmentFilter);
    }

    if (keyword) {
      const kw = keyword.toLowerCase();
      result = result.filter(
        (u) =>
          u.name.toLowerCase().includes(kw) ||
          u.email.toLowerCase().includes(kw) ||
          u.phone.includes(kw)
      );
    }

    return result;
  }, [users, statusFilter, roleFilter, departmentFilter, keyword]);

  const getDepartmentName = (deptId: string) => {
    const dept = departments.find((d) => d.id === deptId);
    return dept?.name || '-';
  };

  const handleAdd = () => {
    setEditingUser(null);
    form.resetFields();
    form.setFieldsValue({
      role: 'employee',
      status: 'active',
    });
    setModalVisible(true);
  };

  const handleEdit = (record: UserType) => {
    setEditingUser(record);
    form.setFieldsValue({
      name: record.name,
      email: record.email,
      phone: record.phone,
      role: record.role,
      departmentId: record.departmentId,
      status: record.status,
    });
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      if (editingUser) {
        const { password, ...updates } = values;
        await updateUser(editingUser.id, updates);
        message.success('修改成功');
      } else {
        if (!values.password) {
          message.error('请设置初始密码');
          setSubmitting(false);
          return;
        }
        await createUser(values as UserFormValues & { password: string });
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
      await deleteUser(id);
      message.success('删除成功');
      loadData();
    } catch (error) {
      console.error('Delete error:', error);
      message.error('删除失败');
    }
  };

  const handleToggleStatus = async (record: UserType) => {
    try {
      const newStatus = record.status === 'active' ? 'inactive' : 'active';
      await updateUser(record.id, { status: newStatus });
      message.success(`已${newStatus === 'active' ? '启用' : '禁用'}该用户`);
      loadData();
    } catch (error) {
      console.error('Toggle status error:', error);
      message.error('操作失败');
    }
  };

  const handleResetPassword = (record: UserType) => {
    setPasswordModal({
      visible: true,
      userId: record.id,
      userName: record.name,
    });
  };

  const getStatusTag = (status: string) => {
    if (status === 'active') {
      return <Tag color="success">启用</Tag>;
    }
    return <Tag color="default">禁用</Tag>;
  };

  const getRoleTag = (role: UserRole) => {
    return (
      <Tag color={USER_ROLE_COLORS[role]} icon={<Shield className="w-3 h-3" />}>
        {USER_ROLE_LABELS[role]}
      </Tag>
    );
  };

  const roleOptions: { value: UserRole; label: string }[] = [
    { value: 'employee', label: '普通员工' },
    { value: 'manager', label: '部门经理' },
    { value: 'finance', label: '财务人员' },
    { value: 'admin', label: '系统管理员' },
    { value: 'executive', label: '高级管理者' },
  ];

  const columns: ColumnsType<UserType> = [
    {
      title: '用户信息',
      key: 'userInfo',
      width: 220,
      render: (_, record) => (
        <div className="flex items-center gap-3">
          <Avatar size={40} className="bg-gradient-to-br from-blue-500 to-blue-600">
            <User className="w-5 h-5" />
          </Avatar>
          <div>
            <div className="font-medium text-gray-800">{record.name}</div>
            <div className="text-xs text-gray-500">{record.email}</div>
          </div>
        </div>
      ),
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      width: 120,
      render: (role) => getRoleTag(role),
    },
    {
      title: '所属部门',
      dataIndex: 'departmentId',
      key: 'departmentId',
      width: 150,
      render: (deptId) => (
        <div className="flex items-center gap-1">
          <Building2 className="w-3 h-3 text-gray-500" />
          <span>{getDepartmentName(deptId)}</span>
        </div>
      ),
    },
    {
      title: '手机号',
      dataIndex: 'phone',
      key: 'phone',
      width: 130,
      render: (phone) => (
        <div className="flex items-center gap-1">
          <Phone className="w-3 h-3 text-gray-500" />
          <span className="font-mono text-sm">{phone}</span>
        </div>
      ),
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
      width: 200,
      render: (email) => (
        <div className="flex items-center gap-1">
          <Mail className="w-3 h-3 text-gray-500" />
          <span className="text-sm">{email}</span>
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
      width: 200,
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
          <Tooltip title="重置密码">
            <Button
              type="text"
              size="small"
              icon={<Lock className="w-4 h-4 text-purple-500" />}
              onClick={() => handleResetPassword(record)}
            />
          </Tooltip>
          <Popconfirm
            title={record.status === 'active' ? '确定禁用该用户？' : '确定启用该用户？'}
            description={record.status === 'active' ? '禁用后该用户将无法登录系统' : '启用后该用户恢复正常登录'}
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
            title="确定删除该用户？"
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
        <Users className="w-5 h-5 text-blue-600" />
        <h2 className="text-lg font-semibold text-gray-800">用户管理</h2>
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
              新增用户
            </Button>
          </div>
        </div>

        <Row gutter={[16, 16]} align="bottom" className="mb-4">
          <Col xs={24} sm={12} md={6} lg={5}>
            <label className="block text-sm font-medium text-gray-700 mb-1">状态筛选</label>
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: '100%' }}
              size="large"
            >
              <Option value="all">全部状态</Option>
              <Option value="active">启用</Option>
              <Option value="inactive">禁用</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6} lg={5}>
            <label className="block text-sm font-medium text-gray-700 mb-1">角色筛选</label>
            <Select
              value={roleFilter}
              onChange={setRoleFilter}
              style={{ width: '100%' }}
              size="large"
            >
              <Option value="all">全部角色</Option>
              {roleOptions.map((r) => (
                <Option key={r.value} value={r.value}>
                  {r.label}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6} lg={5}>
            <label className="block text-sm font-medium text-gray-700 mb-1">部门筛选</label>
            <Select
              value={departmentFilter}
              onChange={setDepartmentFilter}
              style={{ width: '100%' }}
              size="large"
              showSearch
              optionFilterProp="children"
            >
              <Option value="all">全部部门</Option>
              {departments.map((d) => (
                <Option key={d.id} value={d.id}>
                  {d.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6} lg={9}>
            <label className="block text-sm font-medium text-gray-700 mb-1">关键词搜索</label>
            <Input
              placeholder="姓名、邮箱或手机号"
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
          dataSource={filteredUsers}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 个用户`,
            pageSizeOptions: ['10', '20', '50', '100'],
          }}
          locale={{
            emptyText: (
              <Empty
                description="暂无用户数据"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-blue-600" />
            <span>{editingUser ? '编辑用户' : '新增用户'}</span>
          </div>
        }
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        okText={editingUser ? '保存修改' : '确认添加'}
        cancelText="取消"
        confirmLoading={submitting}
        width={560}
      >
        <Form form={form} layout="vertical" className="mt-4">
          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="姓名"
                rules={[
                  { required: true, message: '请输入姓名' },
                  { max: 20, message: '姓名最多20个字符' },
                ]}
              >
                <Input size="large" placeholder="请输入姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="role"
                label="角色"
                rules={[{ required: true, message: '请选择角色' }]}
              >
                <Select size="large" placeholder="请选择角色">
                  {roleOptions.map((r) => (
                    <Option key={r.value} value={r.value}>
                      {r.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="email"
                label="邮箱"
                rules={[
                  { required: true, message: '请输入邮箱' },
                  { type: 'email', message: '请输入有效的邮箱地址' },
                ]}
              >
                <Input size="large" placeholder="请输入邮箱" prefix={<Mail className="w-4 h-4 text-gray-400" />} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="手机号"
                rules={[
                  { required: true, message: '请输入手机号' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号' },
                ]}
              >
                <Input size="large" placeholder="请输入手机号" prefix={<Phone className="w-4 h-4 text-gray-400" />} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={[16, 0]}>
            <Col span={12}>
              <Form.Item
                name="departmentId"
                label="所属部门"
                rules={[{ required: true, message: '请选择部门' }]}
              >
                <Select
                  size="large"
                  placeholder="请选择部门"
                  showSearch
                  optionFilterProp="children"
                >
                  {departments.map((d) => (
                    <Option key={d.id} value={d.id}>
                      {d.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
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
            </Col>
          </Row>

          {!editingUser && (
            <>
              <Divider />
              <Form.Item
                name="password"
                label="初始密码"
                rules={[
                  { required: true, message: '请设置初始密码' },
                  { min: 6, message: '密码至少6位字符' },
                  { max: 20, message: '密码最多20位字符' },
                ]}
              >
                <Input.Password
                  size="large"
                  placeholder="请设置初始密码"
                  iconRender={(visible) => (visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />)}
                />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>

      <PasswordModal
        visible={passwordModal.visible}
        userId={passwordModal.userId}
        userName={passwordModal.userName}
        onCancel={() => setPasswordModal({ visible: false, userId: '', userName: '' })}
        onSuccess={() => loadData()}
      />
    </div>
  );
};

export default UserManagement;
