import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Menu } from 'antd';
import {
  Settings,
  Building2,
  ListChecks,
  ShieldCheck,
  Users,
  UserCog,
} from 'lucide-react';
import { ROUTER_PATHS } from '../../utils/constants';

const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    {
      key: ROUTER_PATHS.SETTINGS_BASIC,
      icon: <Building2 className="w-5 h-5" />,
      label: '基础配置',
    },
    {
      key: ROUTER_PATHS.SETTINGS_CATEGORIES,
      icon: <ListChecks className="w-5 h-5" />,
      label: '费用类别',
    },
    {
      key: ROUTER_PATHS.SETTINGS_APPROVAL_RULES,
      icon: <ShieldCheck className="w-5 h-5" />,
      label: '审批规则',
    },
    {
      key: ROUTER_PATHS.SETTINGS_DEPARTMENTS,
      icon: <Users className="w-5 h-5" />,
      label: '部门管理',
    },
    {
      key: ROUTER_PATHS.SETTINGS_USERS,
      icon: <UserCog className="w-5 h-5" />,
      label: '用户管理',
    },
  ];

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const getSelectedKey = () => {
    const path = location.pathname;
    const menuItem = menuItems.find(item => path.startsWith(item.key));
    return menuItem ? menuItem.key : ROUTER_PATHS.SETTINGS_BASIC;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2 flex items-center gap-2">
          <Settings className="w-6 h-6" />
          系统设置
        </h1>
        <p className="text-gray-500">管理系统基础配置、费用类别、审批规则等</p>
      </div>

      <div className="flex gap-6">
        <div className="w-56 flex-shrink-0">
          <Menu
            mode="inline"
            selectedKeys={[getSelectedKey()]}
            items={menuItems}
            onClick={handleMenuClick}
            className="border rounded-lg"
          />
        </div>

        <div className="flex-1 min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
