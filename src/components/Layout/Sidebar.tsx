import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus,
  FileText,
  CheckSquare,
  PieChart,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Wallet,
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { usePermission } from '../../hooks/usePermission';

const iconMap: Record<string, React.ElementType> = {
  LayoutDashboard,
  FilePlus,
  FileText,
  CheckSquare,
  PieChart,
  BarChart3,
  Settings,
};

const Sidebar: React.FC = () => {
  const { sidebarCollapsed, toggleSidebar } = useAppStore();
  const { sidebarMenu } = usePermission();
  const location = useLocation();
  const [expandedMenus, setExpandedMenus] = useState<string[]>(['/settings', '/budget']);

  const toggleMenu = (key: string) => {
    setExpandedMenus(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const getIcon = (iconName: string) => {
    const Icon = iconMap[iconName] || FileText;
    return <Icon className="sidebar-icon" />;
  };

  const renderBudgetSubmenu = () => (
    <div className="ml-4 pl-4 border-l border-slate-700">
      <NavLink
        to="/budget/overview"
        className={`sidebar-item text-sm ${
          location.pathname === '/budget/overview' ? 'active' : ''
        }`}
      >
        <span>预算总览</span>
      </NavLink>
      <NavLink
        to="/budget/transfer"
        className={`sidebar-item text-sm ${
          location.pathname === '/budget/transfer' ? 'active' : ''
        }`}
      >
        <span>预算调剂申请</span>
      </NavLink>
      <NavLink
        to="/budget/variance"
        className={`sidebar-item text-sm ${
          location.pathname === '/budget/variance' ? 'active' : ''
        }`}
      >
        <span>预算偏差分析</span>
      </NavLink>
      <NavLink
        to="/budget/draft"
        className={`sidebar-item text-sm ${
          location.pathname === '/budget/draft' ? 'active' : ''
        }`}
      >
        <span>预算草案管理</span>
      </NavLink>
    </div>
  );

  return (
    <aside
      className={`fixed left-0 top-0 bottom-0 bg-slate-800 text-white transition-all duration-300 z-40 flex flex-col ${
        sidebarCollapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className="h-16 flex items-center justify-between px-4 border-b border-slate-700">
        {!sidebarCollapsed && (
          <div className="flex items-center gap-2">
            <Wallet className="w-8 h-8 text-blue-400" />
            <span className="font-bold text-lg tracking-wide">报销管理</span>
          </div>
        )}
        {sidebarCollapsed && (
          <Wallet className="w-8 h-8 text-blue-400 mx-auto" />
        )}
        <button
          onClick={toggleSidebar}
          className="p-1.5 rounded-lg hover:bg-slate-700 transition-colors hidden lg:block"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-5 h-5" />
          ) : (
            <ChevronLeft className="w-5 h-5" />
          )}
        </button>
      </div>

      <nav className="flex-1 py-4 overflow-y-auto">
        {sidebarMenu.map((item) => {
          const isActive = location.pathname === item.key || 
            (location.pathname.startsWith(item.key) && item.key.length > 2);
          const hasChildren = item.key === '/settings' || item.key === '/budget';
          const isExpanded = expandedMenus.includes(item.key);

          return (
            <div key={item.key}>
              <NavLink
                to={item.key}
                className={`sidebar-item ${isActive ? 'active' : ''} ${
                  sidebarCollapsed ? 'justify-center' : ''
                }`}
                onClick={(e) => {
                  if (hasChildren) {
                    e.preventDefault();
                    toggleMenu(item.key);
                  }
                }}
              >
                {getIcon(item.icon)}
                {!sidebarCollapsed && (
                  <span className="flex-1 truncate">{item.label}</span>
                )}
                {!sidebarCollapsed && hasChildren && (
                  <ChevronRight
                    className={`w-4 h-4 transition-transform ${
                      isExpanded ? 'rotate-90' : ''
                    }`}
                  />
                )}
              </NavLink>

              {hasChildren && !sidebarCollapsed && isExpanded && item.key === '/settings' && (
                <div className="ml-4 pl-4 border-l border-slate-700">
                  <NavLink
                    to="/settings/basic"
                    className={`sidebar-item text-sm ${
                      location.pathname === '/settings/basic' ? 'active' : ''
                    }`}
                  >
                    <span>基础配置</span>
                  </NavLink>
                  <NavLink
                    to="/settings/categories"
                    className={`sidebar-item text-sm ${
                      location.pathname === '/settings/categories' ? 'active' : ''
                    }`}
                  >
                    <span>费用类别</span>
                  </NavLink>
                  <NavLink
                    to="/settings/approval-rules"
                    className={`sidebar-item text-sm ${
                      location.pathname === '/settings/approval-rules'
                        ? 'active'
                        : ''
                    }`}
                  >
                    <span>审批规则</span>
                  </NavLink>
                  <NavLink
                    to="/settings/departments"
                    className={`sidebar-item text-sm ${
                      location.pathname === '/settings/departments' ? 'active' : ''
                    }`}
                  >
                    <span>部门管理</span>
                  </NavLink>
                  <NavLink
                    to="/settings/users"
                    className={`sidebar-item text-sm ${
                      location.pathname === '/settings/users' ? 'active' : ''
                    }`}
                  >
                    <span>用户管理</span>
                  </NavLink>
                </div>
              )}

              {hasChildren && !sidebarCollapsed && isExpanded && item.key === '/budget' && (
                renderBudgetSubmenu()
              )}
            </div>
          );
        })}
      </nav>

      {!sidebarCollapsed && (
        <div className="p-4 border-t border-slate-700">
          <div className="bg-slate-700/50 rounded-lg p-3">
            <p className="text-xs text-slate-400 mb-1">系统版本</p>
            <p className="text-sm font-medium text-slate-300">v1.0.0</p>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
