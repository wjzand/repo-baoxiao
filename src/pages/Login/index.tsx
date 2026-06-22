import { useState, useEffect } from 'react';
import { Form, Input, Button, Checkbox, Card, message, Select, ConfigProvider } from 'antd';
import { User, Lock, ChevronRight, Wallet, Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { seedDatabase } from '../../db/seed';
import { getAllUsers } from '../../db/operations';
import { USER_ROLE_LABELS } from '../../utils/constants';
import type { User as UserType } from '../../types';

const Login: React.FC = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [users, setUsers] = useState<UserType[]>([]);
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [initialized, setInitialized] = useState(false);
  const { login, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    const init = async () => {
      try {
        await seedDatabase();
        const allUsers = await getAllUsers();
        setUsers(allUsers);
        setInitialized(true);
      } catch (error) {
        console.error('Failed to initialize:', error);
        setInitialized(true);
      }
    };
    init();
  }, []);

  const handleRoleChange = (role: string) => {
    setSelectedRole(role);
    const user = users.find(u => u.role === role);
    if (user) {
      form.setFieldsValue({
        email: user.email,
        password: user.password,
      });
    }
  };

  const handleSubmit = async (values: { email: string; password: string; remember: boolean }) => {
    setLoading(true);
    try {
      const success = await login(values.email, values.password, values.remember);
      if (success) {
        message.success('登录成功，正在进入系统...');
        setTimeout(() => navigate('/dashboard'), 500);
      } else {
        message.error('邮箱或密码错误，请重试');
      }
    } catch (error) {
      message.error('登录失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const roleOptions = [
    { value: 'employee', label: `${USER_ROLE_LABELS.employee} - 张三` },
    { value: 'manager', label: `${USER_ROLE_LABELS.manager} - 李四` },
    { value: 'finance', label: `${USER_ROLE_LABELS.finance} - 赵六` },
    { value: 'admin', label: `${USER_ROLE_LABELS.admin} - 孙八` },
    { value: 'executive', label: `${USER_ROLE_LABELS.executive} - 周总` },
  ];

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#1e40af',
          borderRadius: 8,
        },
      }}
    >
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center p-4 overflow-hidden relative">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-cyan-500/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-600/10 rounded-full blur-3xl" />
        </div>

        <div className="absolute inset-0 opacity-5">
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `
                linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
              `,
              backgroundSize: '50px 50px',
            }}
          />
        </div>

        <div className="relative z-10 w-full max-w-md animate-fade-in">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-700 rounded-2xl shadow-2xl mb-6">
              <Wallet className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">
              费用报销管理系统
            </h1>
            <p className="text-blue-200/70">
              企业级费用报销与预算控制平台
            </p>
          </div>

          <Card className="shadow-2xl border-0 overflow-hidden bg-white/95 backdrop-blur-sm">
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-600 mb-2">
                快速登录（演示账号）
              </label>
              <Select
                value={selectedRole}
                onChange={handleRoleChange}
                placeholder="选择角色自动填充账号"
                className="w-full"
                options={roleOptions}
                size="large"
              />
            </div>

            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              initialValues={{ remember: true, email: 'zhangsan@example.com', password: '123456' }}
              size="large"
            >
              <Form.Item
                name="email"
                label="邮箱"
                rules={[
                  { required: true, message: '请输入邮箱' },
                  { type: 'email', message: '请输入有效的邮箱地址' },
                ]}
              >
                <Input
                  prefix={<User className="w-5 h-5 text-gray-400" />}
                  placeholder="请输入邮箱"
                  autoComplete="email"
                />
              </Form.Item>

              <Form.Item
                name="password"
                label="密码"
                rules={[
                  { required: true, message: '请输入密码' },
                  { min: 6, message: '密码至少6位' },
                ]}
              >
                <Input.Password
                  prefix={<Lock className="w-5 h-5 text-gray-400" />}
                  placeholder="请输入密码"
                  autoComplete="current-password"
                  iconRender={(visible) =>
                    visible ? (
                      <Eye
                        className="w-5 h-5 text-gray-400 cursor-pointer"
                        onClick={() => setShowPassword(false)}
                      />
                    ) : (
                      <EyeOff
                        className="w-5 h-5 text-gray-400 cursor-pointer"
                        onClick={() => setShowPassword(true)}
                      />
                    )
                  }
                />
              </Form.Item>

              <div className="flex items-center justify-between mb-6">
                <Form.Item name="remember" valuePropName="checked" noStyle>
                  <Checkbox className="text-gray-600">记住我</Checkbox>
                </Form.Item>
                <a
                  href="#"
                  className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                  onClick={(e) => {
                    e.preventDefault();
                    message.info('请联系管理员重置密码');
                  }}
                >
                  忘记密码？
                </a>
              </div>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={loading || !initialized}
                  block
                  size="large"
                  className="h-12 text-base font-medium bg-gradient-to-r from-blue-700 to-blue-800 hover:from-blue-800 hover:to-blue-900"
                >
                  <span className="flex items-center justify-center gap-2">
                    登录系统
                    <ChevronRight className="w-5 h-5" />
                  </span>
                </Button>
              </Form.Item>
            </Form>

            <div className="mt-6 pt-6 border-t border-gray-100">
              <p className="text-xs text-gray-400 text-center">
                默认密码: 123456 | 本系统为演示版本，数据存储在本地浏览器
              </p>
            </div>
          </Card>

          <div className="mt-8 text-center">
            <p className="text-blue-200/50 text-sm">
              © 2024 费用报销管理系统 · 企业级财务解决方案
            </p>
          </div>
        </div>
      </div>
    </ConfigProvider>
  );
};

export default Login;
