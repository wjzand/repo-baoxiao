import { useState, useEffect, useMemo } from 'react';
import {
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Button,
  Card,
  Row,
  Col,
  Upload,
  message,
  Modal,
  Space,
  Divider,
  Tag,
} from 'antd';
import {
  Plus,
  Trash2,
  Save,
  Send,
  Upload as UploadIcon,
  AlertTriangle,
  FileText,
  Calendar,
  DollarSign,
  Briefcase,
  Users,
  MapPin,
} from 'lucide-react';
import type { UploadFile, UploadProps } from 'antd/es/upload/interface';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { useAuthStore } from '../../store/authStore';
import { useExpenseStore } from '../../store/expenseStore';
import {
  getExpenseCategories,
  getBudgets,
} from '../../db/operations';
import { formatCurrency, formatFileSize, generateId } from '../../utils/format';
import { EXPENSE_CATEGORIES, DEFAULT_SYSTEM_CONFIG, ROUTER_PATHS } from '../../utils/constants';
import type { ExpenseCategory, BudgetWithDepartment, ExpenseItem } from '../../types';

const { TextArea } = Input;
const { Option } = Select;

interface ExpenseDetailItem {
  key: string;
  categoryId: string;
  amount: number;
  remark?: string;
}

interface FormValues {
  categoryCode: string;
  totalAmount: number;
  expenseDate: dayjs.Dayjs;
  description: string;
  project?: string;
  items: ExpenseDetailItem[];
  remark?: string;
  entertainmentGuests?: string;
  entertainmentHeadcount?: number;
  travelOrigin?: string;
  travelDestination?: string;
}

const ExpenseApply: React.FC = () => {
  const [form] = Form.useForm<FormValues>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { createReport, submitReport } = useExpenseStore();
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [budgets, setBudgets] = useState<BudgetWithDepartment[]>([]);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [cats, budgetData] = await Promise.all([
          getExpenseCategories(),
          getBudgets(dayjs().year()),
        ]);
        setCategories(cats);
        setBudgets(budgetData);
      } catch (error) {
        console.error('Failed to load data:', error);
        message.error('加载数据失败');
      }
    };
    loadData();
  }, []);

  const selectedCategoryCode = Form.useWatch('categoryCode', form);
  const items = Form.useWatch('items', form);

  const currentCategory = useMemo(() => {
    return EXPENSE_CATEGORIES.find((c) => c.code === selectedCategoryCode);
  }, [selectedCategoryCode]);

  const calculatedTotal = useMemo(() => {
    if (!items || items.length === 0) return 0;
    return items.reduce((sum, item) => sum + (item.amount || 0), 0);
  }, [items]);

  const currentBudget = useMemo(() => {
    if (!user) return null;
    return budgets.find((b) => b.departmentId === user.departmentId);
  }, [budgets, user]);

  const budgetBalance = useMemo(() => {
    if (!currentBudget) return 0;
    return currentBudget.totalAmount - currentBudget.usedAmount - currentBudget.reservedAmount;
  }, [currentBudget]);

  const showEntertainmentFields = selectedCategoryCode === 'entertainment';
  const showTravelFields = selectedCategoryCode === 'travel';

  const categoryOptions = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => ({
      value: cat.code,
      label: cat.name,
    }));
  }, []);

  const subCategoryOptions = useMemo(() => {
    return categories
      .filter((c) => c.parentId)
      .map((cat) => ({
        value: cat.id,
        label: cat.name,
      }));
  }, [categories]);

  const validateAmount = (_: unknown, value: number) => {
    if (value === undefined || value === null) {
      return Promise.reject(new Error('请输入金额'));
    }
    if (value <= 0) {
      return Promise.reject(new Error('金额必须大于0'));
    }
    const decimalPart = value.toString().split('.')[1];
    if (decimalPart && decimalPart.length > 2) {
      return Promise.reject(new Error('金额最多保留2位小数'));
    }
    return Promise.resolve();
  };

  const beforeUpload: UploadProps['beforeUpload'] = (file) => {
    const maxSize = DEFAULT_SYSTEM_CONFIG.maxAttachmentSize;
    if (file.size > maxSize) {
      message.error(`文件大小不能超过 ${formatFileSize(maxSize)}`);
      return Upload.LIST_IGNORE;
    }
    return false;
  };

  const handleFileChange: UploadProps['onChange'] = ({ fileList: newFileList }) => {
    setFileList(newFileList);
  };

  const addDetailItem = () => {
    const newItem: ExpenseDetailItem = {
      key: generateId(),
      categoryId: '',
      amount: 0,
      remark: '',
    };
    const currentItems = form.getFieldValue('items') || [];
    form.setFieldsValue({
      items: [...currentItems, newItem],
    });
  };

  const removeDetailItem = (key: string) => {
    const currentItems = form.getFieldValue('items') || [];
    form.setFieldsValue({
      items: currentItems.filter((item: ExpenseDetailItem) => item.key !== key),
    });
  };

  const checkBudget = (totalAmount: number): boolean => {
    if (!currentBudget) return true;
    return totalAmount <= budgetBalance;
  };

  const saveAsDraft = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const values = await form.validateFields();
      const category = categories.find((c) => c.code === values.categoryCode);
      if (!category) {
        message.error('请选择有效的报销类型');
        return;
      }

      const reportItems: Omit<ExpenseItem, 'id' | 'reportId' | 'createdAt'>[] = values.items
        .filter((item) => item.categoryId && item.amount > 0)
        .map((item) => ({
          categoryId: item.categoryId,
          amount: item.amount,
          remark: item.remark,
        }));

      const result = await createReport(
        {
          applicantId: user.id,
          departmentId: user.departmentId,
          categoryId: category.id,
          totalAmount: values.totalAmount || calculatedTotal,
          description: values.description,
          expenseDate: values.expenseDate.format('YYYY-MM-DD'),
          status: 'draft',
          currentApprovalNode: '',
          urgent: false,
          projectId: values.project,
          entertainmentGuests: values.entertainmentGuests,
          entertainmentHeadcount: values.entertainmentHeadcount,
          travelOrigin: values.travelOrigin,
          travelDestination: values.travelDestination,
        },
        reportItems
      );

      if (result) {
        message.success('草稿保存成功');
        navigate(ROUTER_PATHS.EXPENSE_MY);
      } else {
        message.error('保存失败，请重试');
      }
    } catch (error) {
      console.error('Save draft error:', error);
      if ((error as { errorFields?: unknown[] }).errorFields) {
        message.warning('请完善必填项后再保存');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!user) return;
    setSubmitting(true);
    try {
      const values = await form.validateFields();
      const category = categories.find((c) => c.code === values.categoryCode);
      if (!category) {
        message.error('请选择有效的报销类型');
        return;
      }

      const totalAmount = values.totalAmount || calculatedTotal;

      if (!checkBudget(totalAmount)) {
        setPendingSubmit(true);
        setBudgetModalVisible(true);
        return;
      }

      await submitExpense(values, category.id, totalAmount);
    } catch (error) {
      console.error('Submit error:', error);
      if ((error as { errorFields?: unknown[] }).errorFields) {
        message.error('请检查表单填写是否正确');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submitExpense = async (
    values: FormValues,
    categoryId: string,
    totalAmount: number
  ) => {
    if (!user) return;
    try {
      const reportItems: Omit<ExpenseItem, 'id' | 'reportId' | 'createdAt'>[] = values.items
        .filter((item) => item.categoryId && item.amount > 0)
        .map((item) => ({
          categoryId: item.categoryId,
          amount: item.amount,
          remark: item.remark,
        }));

      const result = await createReport(
        {
          applicantId: user.id,
          departmentId: user.departmentId,
          categoryId,
          totalAmount,
          description: values.description,
          expenseDate: values.expenseDate.format('YYYY-MM-DD'),
          status: 'submitted',
          currentApprovalNode: '',
          urgent: false,
          projectId: values.project,
          entertainmentGuests: values.entertainmentGuests,
          entertainmentHeadcount: values.entertainmentHeadcount,
          travelOrigin: values.travelOrigin,
          travelDestination: values.travelDestination,
        },
        reportItems
      );

      if (result) {
        const submitSuccess = await submitReport(result.id);
        if (submitSuccess) {
          message.success('报销提交成功，已进入审批流程');
          navigate(ROUTER_PATHS.EXPENSE_MY);
        } else {
          message.error('提交审批失败，请重试');
        }
      } else {
        message.error('创建报销单失败，请重试');
      }
    } catch (error) {
      console.error('Submit expense error:', error);
      message.error('提交失败，请重试');
    }
  };

  const confirmOverBudgetSubmit = async () => {
    setBudgetModalVisible(false);
    setSubmitting(true);
    try {
      const values = await form.validateFields();
      const category = categories.find((c) => c.code === values.categoryCode);
      if (!category) {
        message.error('请选择有效的报销类型');
        return;
      }
      const totalAmount = values.totalAmount || calculatedTotal;
      await submitExpense(values, category.id, totalAmount);
    } catch (error) {
      console.error('Confirm submit error:', error);
    } finally {
      setSubmitting(false);
      setPendingSubmit(false);
    }
  };

  const uploadButton = (
    <div>
      <Plus className="w-6 h-6 text-gray-400" />
      <div style={{ marginTop: 8 }}>上传</div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">报销申请</h1>
        <p className="text-gray-500">填写报销信息，提交后进入审批流程</p>
      </div>

      <Form
        form={form}
        layout="vertical"
        initialValues={{
          items: [],
          expenseDate: dayjs(),
        }}
        onValuesChange={(changedValues) => {
          if (changedValues.items) {
            form.setFieldsValue({
              totalAmount: calculatedTotal,
            });
          }
        }}
      >
        <Card className="card mb-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-800 text-lg">基本信息</h3>
          </div>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Form.Item
                name="categoryCode"
                label="报销类型"
                rules={[{ required: true, message: '请选择报销类型' }]}
              >
                <Select placeholder="请选择报销类型" size="large">
                  {categoryOptions.map((option) => (
                    <Option key={option.value} value={option.value}>
                      {option.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="expenseDate"
                label="费用发生日期"
                rules={[{ required: true, message: '请选择日期' }]}
              >
                <DatePicker
                  placeholder="请选择日期"
                  style={{ width: '100%' }}
                  size="large"
                  suffixIcon={<Calendar className="w-4 h-4 text-gray-400" />}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="totalAmount"
                label="费用金额 (元)"
                rules={[
                  { required: true, message: '请输入金额' },
                  { validator: validateAmount },
                ]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="请输入金额"
                  size="large"
                  prefix={<DollarSign className="w-4 h-4 text-gray-400" />}
                  min={0}
                  step={0.01}
                  precision={2}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="project" label="所属项目">
                <Input
                  placeholder="请输入所属项目（可选）"
                  size="large"
                  prefix={<Briefcase className="w-4 h-4 text-gray-400" />}
                />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item
                name="description"
                label="费用描述"
                rules={[{ required: true, message: '请输入费用描述' }]}
              >
                <TextArea
                  placeholder="请详细描述费用情况"
                  rows={3}
                  maxLength={500}
                  showCount
                />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        {showEntertainmentFields && (
          <Card className="card mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-orange-500" />
              <h3 className="font-semibold text-gray-800 text-lg">招待信息</h3>
              <Tag color="orange">招待费专用</Tag>
            </div>
            <Row gutter={[16, 16]}>
              <Col xs={24} md={12}>
                <Form.Item
                  name="entertainmentGuests"
                  label="招待对象"
                  rules={[{ required: true, message: '请输入招待对象' }]}
                >
                  <Input placeholder="请输入招待对象" size="large" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="entertainmentHeadcount"
                  label="招待人数"
                  rules={[
                    { required: true, message: '请输入招待人数' },
                    {
                      validator: (_, value) =>
                        value > 0 ? Promise.resolve() : Promise.reject(new Error('人数必须大于0')),
                    },
                  ]}
                >
                  <InputNumber
                    style={{ width: '100%' }}
                    placeholder="请输入招待人数"
                    size="large"
                    min={1}
                    precision={0}
                  />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        )}

        {showTravelFields && (
          <Card className="card mb-6">
            <div className="flex items-center gap-2 mb-4">
              <MapPin className="w-5 h-5 text-green-500" />
              <h3 className="font-semibold text-gray-800 text-lg">差旅信息</h3>
              <Tag color="green">差旅费专用</Tag>
            </div>
            <Row gutter={[16, 16]}>
              <Col xs={24} md={12}>
                <Form.Item
                  name="travelOrigin"
                  label="出发地"
                  rules={[{ required: true, message: '请输入出发地' }]}
                >
                  <Input placeholder="请输入出发地" size="large" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="travelDestination"
                  label="目的地"
                  rules={[{ required: true, message: '请输入目的地' }]}
                >
                  <Input placeholder="请输入目的地" size="large" />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        )}

        <Card className="card mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-purple-500" />
              <h3 className="font-semibold text-gray-800 text-lg">费用明细</h3>
            </div>
            <Button
              type="primary"
              ghost
              icon={<Plus className="w-4 h-4" />}
              onClick={addDetailItem}
              size="small"
            >
              添加明细
            </Button>
          </div>

          <Form.List name="items">
            {() => {
              const currentItems = form.getFieldValue('items') || [];
              return (
                <div className="space-y-4">
                  {currentItems.length === 0 ? (
                    <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
                      <p className="text-gray-500">暂无费用明细，点击上方按钮添加</p>
                    </div>
                  ) : (
                    currentItems.map((item: ExpenseDetailItem, index: number) => (
                      <div
                        key={item.key}
                        className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg"
                      >
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-semibold text-blue-600">
                            {index + 1}
                          </span>
                        </div>
                        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4">
                          <div className="md:col-span-4">
                            <Form.Item
                              name={['items', index, 'categoryId']}
                              rules={[{ required: true, message: '请选择费用小类' }]}
                              className="mb-0"
                            >
                              <Select placeholder="费用小类" size="large">
                                {subCategoryOptions.map((option) => (
                                  <Option key={option.value} value={option.value}>
                                    {option.label}
                                  </Option>
                                ))}
                              </Select>
                            </Form.Item>
                          </div>
                          <div className="md:col-span-3">
                            <Form.Item
                              name={['items', index, 'amount']}
                              rules={[
                                { required: true, message: '请输入金额' },
                                { validator: validateAmount },
                              ]}
                              className="mb-0"
                            >
                              <InputNumber
                                style={{ width: '100%' }}
                                placeholder="金额"
                                size="large"
                                min={0}
                                step={0.01}
                                precision={2}
                              />
                            </Form.Item>
                          </div>
                          <div className="md:col-span-4">
                            <Form.Item
                              name={['items', index, 'remark']}
                              className="mb-0"
                            >
                              <Input placeholder="备注（可选）" size="large" />
                            </Form.Item>
                          </div>
                          <div className="md:col-span-1 flex items-center justify-center">
                            <Button
                              type="text"
                              danger
                              icon={<Trash2 className="w-4 h-4" />}
                              onClick={() => removeDetailItem(item.key)}
                              size="large"
                            />
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                  {currentItems.length > 0 && (
                    <div className="flex justify-end items-center gap-4 pt-4 border-t border-gray-200">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-600">明细合计：</span>
                        <span className="text-xl font-bold text-blue-600 font-mono">
                          {formatCurrency(calculatedTotal)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            }}
          </Form.List>
        </Card>

        <Card className="card mb-6">
          <div className="flex items-center gap-2 mb-4">
            <UploadIcon className="w-5 h-5 text-cyan-500" />
            <h3 className="font-semibold text-gray-800 text-lg">附件上传</h3>
            <span className="text-sm text-gray-500">
              （支持拖拽上传，单文件不超过 {formatFileSize(DEFAULT_SYSTEM_CONFIG.maxAttachmentSize)}）
            </span>
          </div>
          <Form.Item name="attachments">
            <Upload
              multiple
              listType="picture-card"
              fileList={fileList}
              beforeUpload={beforeUpload}
              onChange={handleFileChange}
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
              maxCount={10}
            >
              {fileList.length >= 10 ? null : uploadButton}
            </Upload>
          </Form.Item>
        </Card>

        <Card className="card mb-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-gray-500" />
            <h3 className="font-semibold text-gray-800 text-lg">备注</h3>
          </div>
          <Form.Item name="remark">
            <TextArea
              placeholder="其他需要说明的情况（可选）"
              rows={2}
              maxLength={200}
              showCount
            />
          </Form.Item>
        </Card>

        {currentBudget && (
          <Card className="card mb-6 bg-blue-50 border-blue-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">部门预算余额</p>
                <p className="text-2xl font-bold text-blue-600 font-mono">
                  {formatCurrency(budgetBalance)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600 mb-1">年度预算总额</p>
                <p className="text-lg font-semibold text-gray-700 font-mono">
                  {formatCurrency(currentBudget.totalAmount)}
                </p>
              </div>
            </div>
          </Card>
        )}

        <div className="flex flex-col sm:flex-row gap-4 justify-end sticky bottom-0 bg-white p-4 border-t border-gray-200 rounded-t-xl -mx-4 -mb-4 z-10">
          <Space size="middle">
            <Button
              size="large"
              icon={<Save className="w-4 h-4" />}
              onClick={saveAsDraft}
              loading={saving}
              className="h-11 px-8"
            >
              暂存草稿
            </Button>
            <Button
              type="primary"
              size="large"
              icon={<Send className="w-4 h-4" />}
              onClick={handleSubmit}
              loading={submitting}
              className="h-11 px-8 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
            >
              提交报销
            </Button>
          </Space>
        </div>
      </Form>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-orange-500" />
            <span>预算超支预警</span>
          </div>
        }
        open={budgetModalVisible}
        onOk={confirmOverBudgetSubmit}
        onCancel={() => {
          setBudgetModalVisible(false);
          setPendingSubmit(false);
        }}
        okText="确认提交"
        cancelText="返回修改"
        okButtonProps={{ danger: true }}
        confirmLoading={submitting}
      >
        <div className="space-y-4">
          <div className="p-4 bg-orange-50 rounded-lg border border-orange-100">
            <p className="text-orange-700 font-medium mb-2">当前报销金额已超出部门预算余额</p>
            <div className="grid grid-cols-2 gap-4 mt-3">
              <div>
                <p className="text-sm text-gray-500">报销金额</p>
                <p className="text-lg font-bold text-red-600 font-mono">
                  {formatCurrency(form.getFieldValue('totalAmount') || calculatedTotal)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">预算余额</p>
                <p className="text-lg font-bold text-orange-600 font-mono">
                  {formatCurrency(budgetBalance)}
                </p>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-orange-200">
              <p className="text-sm text-gray-600">
                超出金额：
                <span className="font-bold text-red-600 ml-1">
                  {formatCurrency(
                    (form.getFieldValue('totalAmount') || calculatedTotal) - budgetBalance
                  )}
                </span>
              </p>
            </div>
          </div>
          <p className="text-gray-600">
            超出预算的报销申请可能需要更高级别的审批，是否确认提交？
          </p>
        </div>
      </Modal>
    </div>
  );
};

export default ExpenseApply;
