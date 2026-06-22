import { useState, useEffect, useMemo } from 'react';
import { Row, Col, Card, Progress, List, Tag, Button, Empty, Spin, Divider, Badge } from 'antd';
import ReactECharts from 'echarts-for-react';
import {
  FileText,
  Clock,
  AlertCircle,
  AlertTriangle,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  FilePlus,
  CheckSquare,
  PieChart,
  TrendingUp,
  Repeat,
  Flame,
  User as UserIcon,
  MessageSquare,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { usePermission } from '../../hooks/usePermission';
import { getExpenseReports, getBudgets, getPendingApprovals, getBudgetTransferRequests, getBudgetVarianceAnalyses } from '../../db/operations';
import { formatCurrency, formatPercent, getBudgetStatusColor } from '../../utils/format';
import { EXPENSE_STATUS_COLORS, EXPENSE_STATUS_LABELS, ROUTER_PATHS, BUDGET_TRANSFER_STATUS_LABELS, BUDGET_TRANSFER_STATUS_COLORS } from '../../utils/constants';
import { isOverdue, formatRelativeTime, formatDateTime } from '../../utils/date';
import type { ExpenseReportWithDetails, BudgetWithDepartment, BudgetTransferRequest, BudgetVarianceAnalysis } from '../../types';

const Dashboard: React.FC = () => {
  const { user } = useAuthStore();
  const { systemConfig } = useAppStore();
  const { canApprove, canViewDepartmentData, canViewAllData, hasRole } = usePermission();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [myReports, setMyReports] = useState<ExpenseReportWithDetails[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<ExpenseReportWithDetails[]>([]);
  const [budgets, setBudgets] = useState<BudgetWithDepartment[]>([]);
  const [transferRequests, setTransferRequests] = useState<BudgetTransferRequest[]>([]);
  const [varianceAnalyses, setVarianceAnalyses] = useState<BudgetVarianceAnalysis[]>([]);

  useEffect(() => {
    const loadData = async () => {
      if (!user) return;
      setLoading(true);
      try {
        const [reports, approvals, budgetData, transfers, variances] = await Promise.all([
          getExpenseReports({ applicantId: user.id }),
          canApprove ? getPendingApprovals(user.id, user.role, user.departmentId) : Promise.resolve([]),
          canViewDepartmentData ? getBudgets(dayjs().year()) : Promise.resolve([]),
          canViewDepartmentData ? getBudgetTransferRequests({ status: 'submitted' }) : Promise.resolve([]),
          canViewDepartmentData ? getBudgetVarianceAnalyses() : Promise.resolve([]),
        ]);
        setMyReports(reports);
        setPendingApprovals(approvals);
        setBudgets(budgetData);
        setTransferRequests(transfers);
        setVarianceAnalyses(variances);
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [user, canApprove, canViewDepartmentData]);

  const stats = useMemo(() => {
    const now = dayjs();
    const monthStart = now.startOf('month');
    const monthEnd = now.endOf('month');

    const thisMonthReports = myReports.filter(
      (r) => dayjs(r.createdAt).isBetween(monthStart, monthEnd, 'day', '[]')
    );
    const lastMonthReports = myReports.filter((r) =>
      dayjs(r.createdAt).isBetween(
        monthStart.subtract(1, 'month'),
        monthEnd.subtract(1, 'month'),
        'day',
        '[]'
      )
    );

    const thisMonthAmount = thisMonthReports.reduce((sum, r) => sum + r.totalAmount, 0);
    const lastMonthAmount = lastMonthReports.reduce((sum, r) => sum + r.totalAmount, 0);
    const amountDelta = lastMonthAmount > 0 ? (thisMonthAmount - lastMonthAmount) / lastMonthAmount : 0;

    const pendingCount = myReports.filter(
      (r) => r.status === 'department_approval' || r.status === 'finance_review'
    ).length;

    const yearBudget = canViewDepartmentData
      ? budgets.find((b) => b.departmentId === user.departmentId && b.year === now.year())
      : null;

    const annualLimit = yearBudget ? yearBudget.totalAmount / 12 : 5000;
    const yearUsed = yearBudget ? yearBudget.usedAmount : thisMonthAmount * 6;
    const yearRemaining = Math.max(0, annualLimit * 12 - yearUsed);

    return {
      monthCount: thisMonthReports.length,
      monthAmount: thisMonthAmount,
      amountDelta,
      pendingCount,
      yearRemaining,
      yearUsed,
      yearBudget,
      criticalVarianceCount: varianceAnalyses.filter((v) => Math.abs(v.varianceRate) > 0.2).length,
      warningVarianceCount: varianceAnalyses.filter(
        (v) => Math.abs(v.varianceRate) > 0.1 && Math.abs(v.varianceRate) <= 0.2
      ).length,
      unreadVarianceCount: varianceAnalyses.filter((v) => !v.isRead).length,
      pendingTransferCount: transferRequests.filter((t) => t.status === 'submitted' || t.status === 'approving').length,
    };
  }, [myReports, budgets, canViewDepartmentData, user, varianceAnalyses, transferRequests]);

  const trendChartOption = useMemo(() => {
    const months: string[] = [];
    const amounts: number[] = [];
    const budgetLine: number[] = [];

    for (let i = 5; i >= 0; i--) {
      const month = dayjs().subtract(i, 'month');
      months.push(month.format('M月'));
      const monthReports = myReports.filter((r) => dayjs(r.createdAt).isSame(month, 'month'));
      amounts.push(monthReports.reduce((sum, r) => sum + r.totalAmount, 0));
      budgetLine.push(stats.yearBudget ? stats.yearBudget.totalAmount / 12 : 5000);
    }

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#1e293b' },
        formatter: (params: any) => {
          let html = `<div class="font-medium">${params[0].axisValue}</div>`;
          params.forEach((p: any) => {
            html += `<div class="flex items-center gap-2 mt-1">
              <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
              <span>${p.seriesName}: ${formatCurrency(p.value)}</span>
            </div>`;
          });
          return html;
        },
      },
      legend: {
        data: ['实际费用', '预算线'],
        bottom: 0,
        textStyle: { color: '#64748b' },
      },
      grid: {
        left: 60,
        right: 20,
        top: 20,
        bottom: 40,
      },
      xAxis: {
        type: 'category',
        data: months,
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: { color: '#64748b' },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          formatter: (value: number) => `¥${(value / 1000).toFixed(0)}k`,
        },
      },
      series: [
        {
          name: '实际费用',
          type: 'line',
          data: amounts,
          smooth: true,
          symbol: 'circle',
          symbolSize: 8,
          lineStyle: {
            width: 3,
            color: '#1e40af',
          },
          itemStyle: {
            color: '#1e40af',
            borderWidth: 2,
            borderColor: '#fff',
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(30, 64, 175, 0.2)' },
                { offset: 1, color: 'rgba(30, 64, 175, 0.02)' },
              ],
            },
          },
        },
        {
          name: '预算线',
          type: 'line',
          data: budgetLine,
          smooth: true,
          lineStyle: {
            width: 2,
            color: '#94a3b8',
            type: 'dashed',
          },
          itemStyle: { show: false },
        },
      ],
    };
  }, [myReports, stats.yearBudget]);

  const StatCard: React.FC<{
    title: string;
    value: string;
    delta?: number;
    icon: React.ReactNode;
    color: string;
  }> = ({ title, value, delta, icon, color }) => (
    <Card className="stat-card hover:shadow-lg transition-all duration-300 group">
      <div className="flex items-start justify-between">
        <div>
          <p className="stat-label">{title}</p>
          <p className="stat-value" style={{ color }}>
            {value}
          </p>
          {delta !== undefined && (
            <p className={`stat-delta flex items-center gap-1 ${delta >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {delta >= 0 ? (
                <ArrowUpRight className="w-4 h-4" />
              ) : (
                <ArrowDownRight className="w-4 h-4" />
              )}
              <span>{Math.abs(delta * 100).toFixed(1)}%</span>
              <span className="text-gray-400 font-normal ml-1">环比上月</span>
            </p>
          )}
        </div>
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}
          style={{ backgroundColor: `${color}15`, color }}
        >
          {icon}
        </div>
      </div>
    </Card>
  );

  const sortedApprovals = useMemo(() => {
    return [...pendingApprovals].sort((a, b) => {
      const aOverdue = isOverdue(a.createdAt || '', systemConfig?.approvalTimeoutHours || 48);
      const bOverdue = isOverdue(b.createdAt || '', systemConfig?.approvalTimeoutHours || 48);
      if (aOverdue && !bOverdue) return -1;
      if (!aOverdue && bOverdue) return 1;
      return dayjs(a.createdAt).valueOf() - dayjs(b.createdAt).valueOf();
    });
  }, [pendingApprovals, systemConfig]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            欢迎回来，{user?.name}
          </h1>
          <p className="text-gray-500 mt-1">
            {formatDateTime(new Date())} · 祝您工作愉快
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            type="primary"
            size="large"
            icon={<FilePlus className="w-4 h-4" />}
            onClick={() => navigate(ROUTER_PATHS.EXPENSE_APPLY)}
            className="h-10"
          >
            新建报销申请
          </Button>
          {canApprove && (
            <Button
              size="large"
              icon={<CheckSquare className="w-4 h-4" />}
              onClick={() => navigate(ROUTER_PATHS.APPROVAL)}
              className="h-10"
            >
              查看审批列表
            </Button>
          )}
          {canViewDepartmentData && (
            <Button
              size="large"
              icon={<PieChart className="w-4 h-4" />}
              onClick={() => navigate(ROUTER_PATHS.BUDGET)}
              className="h-10"
            >
              查看预算详情
            </Button>
          )}
        </div>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="本月提交报销"
            value={`${stats.monthCount} 单`}
            icon={<FileText className="w-6 h-6" />}
            color="#1e40af"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="本月报销总金额"
            value={formatCurrency(stats.monthAmount)}
            delta={stats.amountDelta}
            icon={<Wallet className="w-6 h-6" />}
            color="#10b981"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="待审批数量"
            value={`${canApprove ? pendingApprovals.length : stats.pendingCount} 单`}
            icon={<Clock className="w-6 h-6" />}
            color="#f59e0b"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="年度剩余额度"
            value={formatCurrency(stats.yearRemaining)}
            icon={<TrendingUp className="w-6 h-6" />}
            color="#8b5cf6"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Badge count={stats.unreadVarianceCount} offset={[-20, 6]}>
            <Card
              className="stat-card hover:shadow-lg transition-all duration-300 cursor-pointer"
              onClick={() => navigate(ROUTER_PATHS.BUDGET_VARIANCE)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="stat-label">预算偏差预警</p>
                  <p className="stat-value" style={{ color: '#ef4444' }}>
                    {stats.criticalVarianceCount + stats.warningVarianceCount}
                    <span className="text-base font-normal ml-2">项</span>
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-600">
                      严重 {stats.criticalVarianceCount}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">
                      警告 {stats.warningVarianceCount}
                    </span>
                  </div>
                </div>
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: '#fef2f2', color: '#ef4444' }}
                >
                  <AlertTriangle className="w-6 h-6" />
                </div>
              </div>
            </Card>
          </Badge>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Badge count={stats.pendingTransferCount} offset={[-20, 6]}>
            <Card
              className="stat-card hover:shadow-lg transition-all duration-300 cursor-pointer"
              onClick={() => navigate(ROUTER_PATHS.BUDGET_TRANSFER)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="stat-label">调剂待办审批</p>
                  <p className="stat-value" style={{ color: '#2563eb' }}>
                    {stats.pendingTransferCount}
                    <span className="text-base font-normal ml-2">项</span>
                  </p>
                  <div className="flex items-center gap-1 mt-2">
                    <Repeat className="w-3.5 h-3.5 text-blue-400" />
                    <span className="text-xs text-gray-500">待处理预算调剂申请</span>
                  </div>
                </div>
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}
                >
                  <Repeat className="w-6 h-6" />
                </div>
              </div>
            </Card>
          </Badge>
        </Col>
      </Row>

      {stats.yearBudget && (
        <Card className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800 text-lg">
              部门预算使用概览 - {stats.yearBudget.departmentName}
            </h3>
            <Tag color="blue">{stats.yearBudget.year} 年度</Tag>
          </div>
          <Row gutter={[24, 16]}>
            <Col xs={24} md={8}>
              <div className="text-center p-4 bg-gray-50 rounded-xl">
                <p className="text-sm text-gray-500 mb-1">年度总预算</p>
                <p className="text-2xl font-bold text-gray-800 font-mono">
                  {formatCurrency(stats.yearBudget.totalAmount)}
                </p>
              </div>
            </Col>
            <Col xs={24} md={8}>
              <div className="text-center p-4 bg-emerald-50 rounded-xl">
                <p className="text-sm text-gray-500 mb-1">已使用金额</p>
                <p className="text-2xl font-bold text-emerald-600 font-mono">
                  {formatCurrency(stats.yearBudget.usedAmount)}
                </p>
              </div>
            </Col>
            <Col xs={24} md={8}>
              <div className="text-center p-4 bg-blue-50 rounded-xl">
                <p className="text-sm text-gray-500 mb-1">剩余金额</p>
                <p className="text-2xl font-bold text-blue-600 font-mono">
                  {formatCurrency(
                    stats.yearBudget.totalAmount - stats.yearBudget.usedAmount
                  )}
                </p>
              </div>
            </Col>
          </Row>
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">预算使用率</span>
              <span
                className="text-sm font-semibold font-mono"
                style={{
                  color: getBudgetStatusColor(
                    stats.yearBudget.usedAmount / stats.yearBudget.totalAmount
                  ),
                }}
              >
                {formatPercent(stats.yearBudget.usedAmount / stats.yearBudget.totalAmount)}
              </span>
            </div>
            <Progress
              percent={(stats.yearBudget.usedAmount / stats.yearBudget.totalAmount) * 100}
              showInfo={false}
              strokeColor={getBudgetStatusColor(
                stats.yearBudget.usedAmount / stats.yearBudget.totalAmount
              )}
              trailColor="#f1f5f9"
              size="small"
            />
            <div className="flex justify-between mt-2 text-xs text-gray-400">
              <span>预警阈值: {systemConfig?.budgetWarningThreshold || 70}%</span>
              <span>临界阈值: {systemConfig?.budgetCriticalThreshold || 90}%</span>
            </div>
          </div>
        </Card>
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card className="card h-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-800 text-lg">费用趋势分析</h3>
              <div className="flex gap-2">
                <Button size="small" type="primary">
                  近6个月
                </Button>
                <Button size="small">近12个月</Button>
              </div>
            </div>
            <div className="h-80">
              <ReactECharts option={trendChartOption} style={{ height: '100%' }} />
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card className="card h-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-800 text-lg">
                {canApprove ? '待处理审批' : '我的报销状态'}
              </h3>
              {sortedApprovals.length > 0 && (
                <Button
                  type="text"
                  size="small"
                  onClick={() =>
                    navigate(canApprove ? ROUTER_PATHS.APPROVAL : ROUTER_PATHS.EXPENSE_MY)
                  }
                  className="flex items-center gap-1 text-blue-600"
                >
                  查看全部 <ChevronRight className="w-4 h-4" />
                </Button>
              )}
            </div>

            {sortedApprovals.length === 0 && myReports.filter(
              (r) => r.status === 'department_approval' || r.status === 'finance_review'
            ).length === 0 ? (
              <Empty description="暂无待处理事项" className="py-12" />
            ) : (
              <List
                dataSource={
                  canApprove
                    ? sortedApprovals.slice(0, 6)
                    : myReports
                        .filter(
                          (r) =>
                            r.status === 'department_approval' ||
                            r.status === 'finance_review'
                        )
                        .slice(0, 6)
                }
                renderItem={(item) => {
                  const overdue = isOverdue(
                    item.createdAt || '',
                    systemConfig?.approvalTimeoutHours || 48
                  );
                  return (
                    <List.Item
                      className={`px-4 py-3 rounded-xl mb-2 cursor-pointer transition-all duration-200 hover:bg-gray-50 ${
                        overdue ? 'bg-red-50 border border-red-100' : 'bg-gray-50'
                      }`}
                      onClick={() =>
                        navigate(
                          canApprove
                            ? ROUTER_PATHS.APPROVAL
                            : `${ROUTER_PATHS.EXPENSE_MY}?id=${item.id}`
                        )
                      }
                    >
                      <div className="flex items-start justify-between w-full gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            {overdue && (
                              <AlertCircle className="w-4 h-4 text-red-500 animate-pulse-soft" />
                            )}
                            <span className="font-medium text-gray-800 truncate">
                              {canApprove ? item.applicantName : item.categoryName}
                            </span>
                            <Tag
                              color={EXPENSE_STATUS_COLORS[item.status]}
                              className="flex-shrink-0"
                            >
                              {EXPENSE_STATUS_LABELS[item.status]}
                            </Tag>
                          </div>
                          <p className="text-sm text-gray-500 truncate">
                            {item.description}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            {formatRelativeTime(item.createdAt)}
                          </p>
                        </div>
                        <span className="text-lg font-bold text-blue-700 font-mono flex-shrink-0">
                          {formatCurrency(item.totalAmount)}
                        </span>
                      </div>
                    </List.Item>
                  );
                }}
              />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
