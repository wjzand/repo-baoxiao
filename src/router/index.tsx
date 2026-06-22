import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { Spin } from 'antd';
import Layout from '../components/Layout';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import ExpenseApply from '../pages/Expense/ExpenseApply';
import ExpenseMy from '../pages/Expense/ExpenseMy';
import Approval from '../pages/Approval';
import Budget from '../pages/Budget';
import Statistics from '../pages/Statistics';
import Settings from '../pages/Settings';
import Categories from '../pages/Settings/Categories';
import ApprovalRules from '../pages/Settings/ApprovalRules';
import Departments from '../pages/Settings/Departments';
import Users from '../pages/Settings/Users';
import BasicConfig from '../pages/Settings/BasicConfig';
import BudgetTransfer from '../pages/Budget/Transfer';
import BudgetVariance from '../pages/Budget/Variance';
import BudgetDraft from '../pages/Budget/Draft';
import { useAuthStore } from '../store/authStore';
import { ROUTER_PATHS } from '../utils/constants';
import { hasPermission } from '../utils/auth';
import type { UserRole } from '../types';

const BudgetLayout: React.FC = () => <Outlet />;

const Loading = () => (
  <div className="flex items-center justify-center h-64">
    <Spin size="large" />
  </div>
);

interface RouteGuardProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

const RouteGuard: React.FC<RouteGuardProps> = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, loading } = useAuthStore();

  if (loading) {
    return <Loading />;
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTER_PATHS.LOGIN} replace />;
  }

  if (allowedRoles && user && !hasPermission(user.role, allowedRoles)) {
    return <Navigate to={ROUTER_PATHS.DASHBOARD} replace />;
  }

  return <>{children}</>;
};

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuthStore();

  if (loading) {
    return <Loading />;
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTER_PATHS.DASHBOARD} replace />;
  }

  return <>{children}</>;
};

export const router = createBrowserRouter([
  {
    path: ROUTER_PATHS.LOGIN,
    element: (
      <PublicRoute>
        <Login />
      </PublicRoute>
    ),
  },
  {
    path: '/',
    element: (
      <RouteGuard>
        <Layout />
      </RouteGuard>
    ),
    children: [
      {
        index: true,
        element: <Navigate to={ROUTER_PATHS.DASHBOARD} replace />,
      },
      {
        path: ROUTER_PATHS.DASHBOARD,
        element: <Dashboard />,
      },
      {
        path: ROUTER_PATHS.EXPENSE_APPLY,
        element: <ExpenseApply />,
      },
      {
        path: ROUTER_PATHS.EXPENSE_MY,
        element: <ExpenseMy />,
      },
      {
        path: ROUTER_PATHS.APPROVAL,
        element: (
          <RouteGuard allowedRoles={['manager', 'finance', 'admin', 'executive']}>
            <Approval />
          </RouteGuard>
        ),
      },
      {
        path: ROUTER_PATHS.BUDGET,
        element: (
          <RouteGuard allowedRoles={['manager', 'finance', 'admin']}>
            <BudgetLayout />
          </RouteGuard>
        ),
        children: [
          {
            index: true,
            element: <Navigate to={ROUTER_PATHS.BUDGET_OVERVIEW} replace />,
          },
          {
            path: 'overview',
            element: <Budget />,
          },
          {
            path: 'transfer',
            element: <BudgetTransfer />,
          },
          {
            path: 'variance',
            element: <BudgetVariance />,
          },
          {
            path: 'draft',
            element: <BudgetDraft />,
          },
        ],
      },
      {
        path: ROUTER_PATHS.STATISTICS,
        element: (
          <RouteGuard allowedRoles={['finance', 'admin', 'executive']}>
            <Statistics />
          </RouteGuard>
        ),
      },
      {
        path: ROUTER_PATHS.SETTINGS,
        element: (
          <RouteGuard allowedRoles={['admin']}>
            <Settings />
          </RouteGuard>
        ),
        children: [
          {
            index: true,
            element: <Navigate to={ROUTER_PATHS.SETTINGS_BASIC} replace />,
          },
          {
            path: ROUTER_PATHS.SETTINGS_CATEGORIES,
            element: <Categories />,
          },
          {
            path: ROUTER_PATHS.SETTINGS_APPROVAL_RULES,
            element: <ApprovalRules />,
          },
          {
            path: ROUTER_PATHS.SETTINGS_DEPARTMENTS,
            element: <Departments />,
          },
          {
            path: ROUTER_PATHS.SETTINGS_USERS,
            element: <Users />,
          },
          {
            path: ROUTER_PATHS.SETTINGS_BASIC,
            element: <BasicConfig />,
          },
        ],
      },
      {
        path: '*',
        element: (
          <div className="flex flex-col items-center justify-center h-96">
            <h1 className="text-6xl font-bold text-gray-300 mb-4">404</h1>
            <p className="text-gray-500 mb-6">页面不存在或您没有权限访问</p>
          </div>
        ),
      },
    ],
  },
]);

export default router;
