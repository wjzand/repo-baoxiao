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
import { USER_ROLE_LABELS } from '../../utils/constants';
import type { ApprovalRule, UserRole, Department, ExpenseCategory } from '../../types';

const { Option } = Select;

interface ApprovalFormValues {
  departmentId?: string;
  categoryId?: string;
  minAmount: number;
  maxAmount: number;
  approvalChain: { role: UserRole; order: number }[];
}

const ApprovalRules: React.FC = () => {
  const [rules, setRules] = useState<ApprovalRule[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRule, setEditingRule] = useState<ApprovalRule | null>(null);
  const [form] = Form.useForm<ApprovalFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [chainRoles, setChainRoles] = useState<UserRole[]>(['manager', 'finance']);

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

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <GitBranch className="w-5 h-5 text-blue-600" />
        <h2 className="text-lg font-semibold text-gray-800">审批规则配置</h2>
      </div>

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
    </div>
  );
};

export default ApprovalRules;
