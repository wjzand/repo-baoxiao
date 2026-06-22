import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ConfigProvider, App as AntdApp, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { seedDatabase } from '../../db/seed';

dayjs.locale('zh-cn');

const Layout: React.FC = () => {
  const { sidebarCollapsed, loadSystemConfig } = useAppStore();
  const { user } = useAuthStore();
  const location = useLocation();

  useEffect(() => {
    const initDB = async () => {
      try {
        await seedDatabase();
      } catch (error) {
        console.error('Failed to seed database:', error);
      }
    };
    initDB();
    loadSystemConfig();
  }, [loadSystemConfig]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const themeConfig = {
    algorithm: theme.defaultAlgorithm,
    token: {
      colorPrimary: '#1e40af',
      colorSuccess: '#10b981',
      colorWarning: '#f59e0b',
      colorError: '#ef4444',
      colorInfo: '#06b6d4',
      borderRadius: 8,
      fontFamily: "'Noto Sans SC', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      fontSize: 14,
    },
    components: {
      Layout: {
        headerBg: '#ffffff',
        siderBg: '#1e293b',
      },
      Menu: {
        itemBg: 'transparent',
        itemSelectedBg: '#1e40af',
        itemHoverBg: '#334155',
        itemColor: '#cbd5e1',
        itemSelectedColor: '#ffffff',
      },
      Button: {
        controlHeight: 36,
        borderRadius: 8,
      },
      Input: {
        controlHeight: 36,
        borderRadius: 8,
      },
      Select: {
        controlHeight: 36,
        borderRadius: 8,
      },
      Table: {
        borderRadius: 12,
        rowHoverBg: '#f8fafc',
        headerBg: '#f8fafc',
        headerColor: '#64748b',
        headerFontWeight: 600,
      },
      Card: {
        borderRadius: 12,
      },
      Modal: {
        borderRadius: 12,
      },
      Drawer: {
        borderRadius: 12,
      },
    },
  };

  return (
    <ConfigProvider locale={zhCN} theme={themeConfig}>
      <AntdApp>
        <div className="min-h-screen bg-gray-50">
          <Sidebar />
          <Header />
          
          <main
            className={`pt-16 min-h-screen transition-all duration-300 ${
              sidebarCollapsed ? 'ml-16' : 'ml-60'
            }`}
          >
            <div className="p-4 sm:p-6 lg:p-8 animate-fade-in">
              <Outlet />
            </div>
          </main>
        </div>
      </AntdApp>
    </ConfigProvider>
  );
};

export default Layout;
