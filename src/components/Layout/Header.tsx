import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Menu,
  LogOut,
  User,
  CheckCircle2,
  Settings,
  ChevronDown,
} from 'lucide-react';
import { Badge, Dropdown, Avatar, List, Button, message } from 'antd';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { usePermission } from '../../hooks/usePermission';
import { USER_ROLE_LABELS, USER_ROLE_COLORS, ROUTER_PATHS } from '../../utils/constants';
import { formatRelativeTime } from '../../utils/date';
import { NOTIFICATION_TYPE_LABELS } from '../../utils/constants';

const Header: React.FC = () => {
  const { user, logout } = useAuthStore();
  const {
    unreadCount,
    notifications,
    loadNotifications,
    loadUnreadCount,
    markAsRead,
    markAllAsRead,
  } = useAppStore();
  const { sidebarCollapsed, setSidebarCollapsed } = useAppStore();
  const navigate = useNavigate();
  const [notificationOpen, setNotificationOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      loadUnreadCount(user.id);
      const interval = setInterval(() => {
        loadUnreadCount(user.id);
      }, 30000);
      return () => clearInterval(interval);
    }
  }, [user, loadUnreadCount]);

  useEffect(() => {
    if (notificationOpen && user) {
      loadNotifications(user.id);
    }
  }, [notificationOpen, user, loadNotifications]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setNotificationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    message.success('已退出登录');
    navigate(ROUTER_PATHS.LOGIN);
  };

  const handleNotificationClick = (notification: any) => {
    markAsRead(notification.id);
    if (notification.relatedId) {
      if (notification.type === 'approval') {
        navigate(ROUTER_PATHS.APPROVAL);
      } else {
        navigate(ROUTER_PATHS.EXPENSE_MY);
      }
    }
    setNotificationOpen(false);
  };

  const handleMarkAllRead = () => {
    if (user) {
      markAllAsRead(user.id);
      message.success('已全部标记为已读');
    }
  };

  const userMenuItems = [
    {
      key: 'profile',
      icon: <User className="w-4 h-4" />,
      label: '个人信息',
      onClick: () => message.info('个人信息功能开发中'),
    },
    {
      key: 'settings',
      icon: <Settings className="w-4 h-4" />,
      label: '系统设置',
      onClick: () => navigate(ROUTER_PATHS.SETTINGS_BASIC),
      disabled: user?.role !== 'admin',
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'logout',
      icon: <LogOut className="w-4 h-4" />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'approval':
        return 'text-blue-600 bg-blue-50';
      case 'budget_warning':
        return 'text-amber-600 bg-amber-50';
      case 'status_change':
        return 'text-emerald-600 bg-emerald-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  return (
    <header
      className={`fixed top-0 right-0 h-16 bg-white border-b border-gray-100 z-30 transition-all duration-300 ${
        sidebarCollapsed ? 'left-16' : 'left-60'
      }`}
    >
      <div className="h-full flex items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors lg:hidden"
          >
            <Menu className="w-5 h-5 text-gray-600" />
          </button>
          <h1 className="text-lg font-semibold text-gray-800 hidden sm:block">
            费用报销与预算管理系统
          </h1>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="relative" ref={notificationRef}>
            <button
              onClick={() => setNotificationOpen(!notificationOpen)}
              className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <Bell className="w-5 h-5 text-gray-600" />
              {unreadCount > 0 && (
                <Badge
                  count={unreadCount}
                  size="small"
                  className="absolute -top-1 -right-1"
                />
              )}
            </button>

            {notificationOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden animate-fade-in z-50">
                <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="font-semibold text-gray-800">通知中心</h3>
                  {unreadCount > 0 && (
                    <Button
                      type="text"
                      size="small"
                      onClick={handleMarkAllRead}
                      className="text-blue-600 h-auto p-0"
                    >
                      全部已读
                    </Button>
                  )}
                </div>

                <div className="max-h-96 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="py-12 text-center text-gray-400">
                      <Bell className="w-12 h-12 mx-auto mb-2 opacity-30" />
                      <p>暂无通知</p>
                    </div>
                  ) : (
                    <List
                      dataSource={notifications.slice(0, 10)}
                      renderItem={(item) => (
                        <List.Item
                          className={`cursor-pointer transition-colors ${
                            !item.read ? 'bg-blue-50/50' : 'hover:bg-gray-50'
                          }`}
                          onClick={() => handleNotificationClick(item)}
                        >
                          <div className="flex items-start gap-3 w-full py-1">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${getNotificationColor(
                                item.type
                              )}`}
                            >
                              {item.type === 'approval' ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : item.type === 'budget_warning' ? (
                                <Bell className="w-4 h-4" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-xs px-2 py-0.5 rounded-full ${getNotificationColor(
                                    item.type
                                  )}`}
                                >
                                  {NOTIFICATION_TYPE_LABELS[item.type]}
                                </span>
                                <span className="text-xs text-gray-400 flex-shrink-0">
                                  {formatRelativeTime(item.createdAt)}
                                </span>
                              </div>
                              <p className="text-sm font-medium text-gray-800 mt-1 truncate">
                                {item.title}
                              </p>
                              <p className="text-xs text-gray-500 truncate">
                                {item.content}
                              </p>
                            </div>
                            {!item.read && (
                              <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-2" />
                            )}
                          </div>
                        </List.Item>
                      )}
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
            <div className="flex items-center gap-2 sm:gap-3 cursor-pointer p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              <Avatar
                size="default"
                className="bg-gradient-to-br from-blue-500 to-blue-700"
              >
                {user?.name?.charAt(0)}
              </Avatar>
              <div className="hidden sm:block text-left">
                <p className="text-sm font-medium text-gray-800 leading-tight">
                  {user?.name}
                </p>
                <p className="text-xs text-gray-500">
                  <Badge
                    color={USER_ROLE_COLORS[user?.role || 'employee']}
                    text={USER_ROLE_LABELS[user?.role || 'employee']}
                  />
                </p>
              </div>
              <ChevronDown className="w-4 h-4 text-gray-400 hidden sm:block" />
            </div>
          </Dropdown>
        </div>
      </div>
    </header>
  );
};

export default Header;
