import { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  InputNumber,
  Button,
  Select,
  message,
  Space,
  Divider,
  Upload,
  Row,
  Col,
  Switch,
  Tag,
} from 'antd';
import {
  Building2,
  Save,
  RefreshCw,
  Upload as UploadIcon,
  FileText,
  Clock,
  Calendar,
  Hash,
  HardDrive,
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { getSystemConfig, updateSystemConfig } from '../../db/operations';
import { DEFAULT_SYSTEM_CONFIG } from '../../utils/constants';
import type { SystemConfig } from '../../types';

const { Option } = Select;

const BasicConfig: React.FC = () => {
  const [form] = Form.useForm();
  const { systemConfig, loadSystemConfig } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (systemConfig) {
      form.setFieldsValue({
        companyName: systemConfig.companyName,
        fiscalYearStartMonth: systemConfig.fiscalYearStartMonth,
        reportNoPrefix: systemConfig.reportNoPrefix,
        maxAttachmentSize: systemConfig.maxAttachmentSize / (1024 * 1024),
        approvalTimeoutHours: systemConfig.approvalTimeoutHours,
      });
    }
  }, [systemConfig, form]);

  const handleSubmit = async (values: any) => {
    setSaving(true);
    try {
      const updates: Partial<SystemConfig> = {
        companyName: values.companyName,
        fiscalYearStartMonth: values.fiscalYearStartMonth,
        reportNoPrefix: values.reportNoPrefix,
        maxAttachmentSize: values.maxAttachmentSize * 1024 * 1024,
        approvalTimeoutHours: values.approvalTimeoutHours,
      };

      await updateSystemConfig(updates);
      await loadSystemConfig();
      message.success('配置保存成功');
    } catch (error) {
      console.error('Save config error:', error);
      message.error('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    form.setFieldsValue({
      companyName: DEFAULT_SYSTEM_CONFIG.companyName,
      fiscalYearStartMonth: DEFAULT_SYSTEM_CONFIG.fiscalYearStartMonth,
      reportNoPrefix: DEFAULT_SYSTEM_CONFIG.reportNoPrefix,
      maxAttachmentSize: DEFAULT_SYSTEM_CONFIG.maxAttachmentSize / (1024 * 1024),
      approvalTimeoutHours: DEFAULT_SYSTEM_CONFIG.approvalTimeoutHours,
    });
    message.info('已恢复默认配置');
  };

  const monthOptions = Array.from({ length: 12 }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Building2 className="w-5 h-5 text-blue-600" />
        <h2 className="text-lg font-semibold text-gray-800">基础配置</h2>
      </div>

      <Card className="card">
        <div className="max-w-3xl mx-auto">
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            initialValues={{
              companyName: DEFAULT_SYSTEM_CONFIG.companyName,
              fiscalYearStartMonth: DEFAULT_SYSTEM_CONFIG.fiscalYearStartMonth,
              reportNoPrefix: DEFAULT_SYSTEM_CONFIG.reportNoPrefix,
              maxAttachmentSize: DEFAULT_SYSTEM_CONFIG.maxAttachmentSize / (1024 * 1024),
              approvalTimeoutHours: DEFAULT_SYSTEM_CONFIG.approvalTimeoutHours,
            }}
          >
            <div className="mb-6">
              <h3 className="text-md font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <Building2 className="w-4 h-4" />
                公司信息
              </h3>
              <Form.Item
                name="companyName"
                label="公司名称"
                rules={[
                  { required: true, message: '请输入公司名称' },
                  { max: 50, message: '公司名称最多50个字符' },
                ]}
              >
                <Input
                  placeholder="请输入公司名称"
                  size="large"
                  prefix={<Building2 className="w-4 h-4 text-gray-400" />}
                />
              </Form.Item>
            </div>

            <Divider />

            <div className="mb-6">
              <h3 className="text-md font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                财务年度设置
              </h3>
              <Form.Item
                name="fiscalYearStartMonth"
                label="财务年度起始月份"
                rules={[{ required: true, message: '请选择起始月份' }]}
                extra="选择每年的哪个月份作为财务年度的开始"
              >
                <Select size="large" placeholder="请选择月份">
                  {monthOptions.map((month) => (
                    <Option key={month} value={month}>
                      {month} 月
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </div>

            <Divider />

            <div className="mb-6">
              <h3 className="text-md font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <Hash className="w-4 h-4" />
                编号规则
              </h3>
              <Form.Item
                name="reportNoPrefix"
                label="报销单号前缀"
                rules={[
                  { required: true, message: '请输入单号前缀' },
                  { max: 10, message: '前缀最多10个字符' },
                  { pattern: /^[A-Za-z0-9]+$/, message: '只能包含字母和数字' },
                ]}
                extra="报销单号将以此前缀开头，例如 BX20240101001"
              >
                <Input
                  placeholder="请输入单号前缀"
                  size="large"
                  maxLength={10}
                  style={{ textTransform: 'uppercase' }}
                />
              </Form.Item>
            </div>

            <Divider />

            <div className="mb-6">
              <h3 className="text-md font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <HardDrive className="w-4 h-4" />
                附件设置
              </h3>
              <Form.Item
                name="maxAttachmentSize"
                label="单文件最大大小 (MB)"
                rules={[
                  { required: true, message: '请输入最大文件大小' },
                  { type: 'number', min: 1, max: 100, message: '大小范围1-100MB' },
                ]}
                extra="设置单个附件的最大上传大小"
              >
                <InputNumber
                  size="large"
                  min={1}
                  max={100}
                  step={1}
                  style={{ width: '100%' }}
                  addonAfter="MB"
                />
              </Form.Item>
            </div>

            <Divider />

            <div className="mb-6">
              <h3 className="text-md font-semibold text-gray-700 mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                审批设置
              </h3>
              <Form.Item
                name="approvalTimeoutHours"
                label="审批超时时长 (小时)"
                rules={[
                  { required: true, message: '请输入超时时长' },
                  { type: 'number', min: 1, max: 168, message: '时长范围1-168小时' },
                ]}
                extra="超过此时长未处理的审批将自动标记为超时，并发送提醒通知"
              >
                <InputNumber
                  size="large"
                  min={1}
                  max={168}
                  step={1}
                  style={{ width: '100%' }}
                  addonAfter="小时"
                />
              </Form.Item>
            </div>

            <Divider />

            <div className="flex justify-end gap-4 pt-4">
              <Button
                size="large"
                icon={<RefreshCw className="w-4 h-4" />}
                onClick={handleReset}
              >
                恢复默认
              </Button>
              <Button
                type="primary"
                size="large"
                htmlType="submit"
                loading={saving}
                icon={<Save className="w-4 h-4" />}
                className="h-10 px-8"
              >
                保存配置
              </Button>
            </div>
          </Form>
        </div>
      </Card>
    </div>
  );
};

export default BasicConfig;
