import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Row,
  Col,
  Card,
  Button,
  Select,
  DatePicker,
  Tag,
  Modal,
  Table,
  Progress,
  message,
  Spin,
  Empty,
  Tooltip,
  Space,
  Dropdown,
} from 'antd';
import type { MenuProps } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import ReactECharts from 'echarts-for-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Clock,
  PieChart as PieChartIcon,
  BarChart3,
  LineChart,
  Download,
  Filter,
  RefreshCw,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Building2,
  Users,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
} from 'lucide-react';
import dayjs from 'dayjs';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { usePermission } from '../../hooks/usePermission';
import {
  getStatistics,
  getExpenseReports,
  getBudgets,
  getExpenseCategories,
  getDepartments,
  getAllUsers,
} from '../../db/operations';
import {
  formatCurrency,
  formatPercent,
  getBudgetStatusColor,
  getBudgetStatusBgColor,
  generateId,
} from '../../utils/format';
import {
  formatDate,
  formatDateTime,
  getCurrentYear,
  getCurrentMonthStart,
  getCurrentMonthEnd,
  getMonthRange,
  getMonthLabels,
  getQuarterMonths,
} from '../../utils/date';
import {
  ROUTER_PATHS,
  EXPENSE_STATUS_LABELS,
  EXPENSE_STATUS_COLORS,
  DEFAULT_SYSTEM_CONFIG,
} from '../../utils/constants';
import type {
  ExpenseReportWithDetails,
  BudgetWithDepartment,
  Department,
  ExpenseCategory,
  User,
} from '../../types';

const { RangePicker } = DatePicker;
const { Option } = Select;

interface DepartmentExpenseDetail {
  id: string;
  departmentId: string;
  departmentName: string;
  budgetAmount: number;
  usedAmount: number;
  remainingAmount: number;
  usageRate: number;
  isOverBudget: boolean;
  overAmount: number;
  overRate: number;
}

interface UserExpenseDetail {
  id: string;
  userId: string;
  userName: string;
  departmentId: string;
  departmentName: string;
  totalAmount: number;
  reportCount: number;
}

interface CategoryData {
  categoryId: string;
  categoryName: string;
  amount: number;
  percentage: number;
}

type TimeRangeType = 'month' | 'quarter' | 'year';
type ChartTimeRange = 'month' | 'quarter' | 'year';

const Statistics: React.FC = () => {
  const { user } = useAuthStore();
  const { systemConfig } = useAppStore();
  const { canViewAllData, canViewDepartmentData } = usePermission();

  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [budgets, setBudgets] = useState<BudgetWithDepartment[]>([]);
  const [expenseReports, setExpenseReports] = useState<ExpenseReportWithDetails[]>([]);

  const [timeRangeType, setTimeRangeType] = useState<TimeRangeType>('month');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>([
    dayjs(getCurrentMonthStart()),
    dayjs(getCurrentMonthEnd()),
  ]);

  const [pieChartTimeRange, setPieChartTimeRange] = useState<ChartTimeRange>('month');
  const [exportLoading, setExportLoading] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedDepartmentDetail, setSelectedDepartmentDetail] = useState<DepartmentExpenseDetail | null>(null);
  const [userExpenseDetails, setUserExpenseDetails] = useState<UserExpenseDetail[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const warningThreshold = (systemConfig?.budgetWarningThreshold || DEFAULT_SYSTEM_CONFIG.budgetWarningThreshold) / 100;
  const criticalThreshold = (systemConfig?.budgetCriticalThreshold || DEFAULT_SYSTEM_CONFIG.budgetCriticalThreshold) / 100;

  useEffect(() => {
    const loadBaseData = async () => {
      setLoading(true);
      try {
        const [depts, cats, userList, budgetData] = await Promise.all([
          getDepartments(),
          getExpenseCategories(),
          getAllUsers(),
          getBudgets(getCurrentYear()),
        ]);
        setDepartments(depts);
        setCategories(cats);
        setUsers(userList);
        setBudgets(budgetData);
      } catch (error) {
        console.error('Failed to load base data:', error);
        message.error('加载基础数据失败');
      } finally {
        setLoading(false);
      }
    };
    loadBaseData();
  }, []);

  useEffect(() => {
    loadExpenseReports();
  }, [dateRange, selectedDepartment, selectedCategory]);

  const loadExpenseReports = useCallback(async () => {
    if (!dateRange?.[0] || !dateRange?.[1]) return;
    
    setLoading(true);
    try {
      const reports = await getExpenseReports({
        startDate: dateRange[0].format('YYYY-MM-DD'),
        endDate: dateRange[1].format('YYYY-MM-DD'),
        departmentId: selectedDepartment || undefined,
        status: 'paid',
      });
      
      const filteredReports = selectedCategory
        ? reports.filter(r => r.categoryId === selectedCategory)
        : reports;
      
      setExpenseReports(filteredReports);
    } catch (error) {
      console.error('Failed to load expense reports:', error);
      message.error('加载报销数据失败');
    } finally {
      setLoading(false);
    }
  }, [dateRange, selectedDepartment, selectedCategory]);

  const handleTimeRangeTypeChange = (type: TimeRangeType) => {
    setTimeRangeType(type);
    const now = dayjs();
    let start: Dayjs, end: Dayjs;
    
    switch (type) {
      case 'month':
        start = now.startOf('month');
        end = now.endOf('month');
        break;
      case 'quarter':
        const quarter = now.quarter();
        const [qStart, qEnd] = getQuarterMonths(quarter);
        start = dayjs(`${now.year()}-${String(qStart).padStart(2, '0')}-01`);
        end = dayjs(`${now.year()}-${String(qEnd).padStart(2, '0')}-${new Date(now.year(), qEnd, 0).getDate()}`);
        break;
      case 'year':
        start = now.startOf('year');
        end = now.endOf('year');
        break;
    }
    
    setDateRange([start, end]);
  };

  const overviewStats = useMemo(() => {
    const now = dayjs();
    const monthStart = now.startOf('month');
    const monthEnd = now.endOf('month');
    const lastMonthStart = monthStart.subtract(1, 'month');
    const lastMonthEnd = monthEnd.subtract(1, 'month');

    const thisMonthReports = expenseReports.filter(
      (r) => dayjs(r.paidAt).isBetween(monthStart, monthEnd, 'day', '[]')
    );
    const lastMonthReports = expenseReports.filter(
      (r) => dayjs(r.paidAt).isBetween(lastMonthStart, lastMonthEnd, 'day', '[]')
    );

    const thisMonthAmount = thisMonthReports.reduce((sum, r) => sum + r.totalAmount, 0);
    const lastMonthAmount = lastMonthReports.reduce((sum, r) => sum + r.totalAmount, 0);
    const monthGrowthRate = lastMonthAmount > 0 ? (thisMonthAmount - lastMonthAmount) / lastMonthAmount : 0;

    const currentYearBudgets = budgets.filter(b => b.year === now.year());
    const totalBudget = currentYearBudgets.reduce((sum, b) => sum + b.totalAmount, 0);
    const totalUsed = currentYearBudgets.reduce((sum, b) => sum + b.usedAmount, 0);
    const budgetUsageRate = totalBudget > 0 ? totalUsed / totalBudget : 0;
    const monthlyBudgetUsage = totalBudget > 0 ? thisMonthAmount / (totalBudget / 12) : 0;

    const approvedReports = expenseReports.filter(
      (r) => r.status === 'paid' && r.approvals && r.approvals.length > 0
    );
    let totalApprovalHours = 0;
    let approvalCount = 0;
    for (const report of approvedReports) {
      if (report.submittedAt && report.approvals && report.approvals.length > 0) {
        const lastApproval = report.approvals[report.approvals.length - 1];
        const hours = dayjs(lastApproval.createdAt).diff(dayjs(report.submittedAt), 'hour');
        if (hours > 0) {
          totalApprovalHours += hours;
          approvalCount++;
        }
      }
    }
    const avgApprovalHours = approvalCount > 0 ? totalApprovalHours / approvalCount : 0;

    const getStatColor = (value: number, type: 'budget' | 'growth' | 'time') => {
      if (type === 'budget') {
        if (value >= criticalThreshold) return '#ef4444';
        if (value >= warningThreshold) return '#f59e0b';
        return '#10b981';
      }
      if (type === 'growth') {
        return value >= 0 ? '#10b981' : '#ef4444';
      }
      if (type === 'time') {
        if (value <= 24) return '#10b981';
        if (value <= 48) return '#f59e0b';
        return '#ef4444';
      }
      return '#1e40af';
    };

    return {
      monthTotal: thisMonthAmount,
      monthGrowthRate,
      budgetUsageRate,
      monthlyBudgetUsage,
      avgApprovalHours,
      getStatColor,
    };
  }, [expenseReports, budgets, warningThreshold, criticalThreshold]);

  const categoryData = useMemo((): CategoryData[] => {
    const data: Record<string, number> = {};
    
    const now = dayjs();
    let start: Dayjs, end: Dayjs;
    
    switch (pieChartTimeRange) {
      case 'month':
        start = now.startOf('month');
        end = now.endOf('month');
        break;
      case 'quarter':
        const quarter = now.quarter();
        const [qStart, qEnd] = getQuarterMonths(quarter);
        start = dayjs(`${now.year()}-${String(qStart).padStart(2, '0')}-01`);
        end = dayjs(`${now.year()}-${String(qEnd).padStart(2, '0')}-${new Date(now.year(), qEnd, 0).getDate()}`);
        break;
      case 'year':
        start = now.startOf('year');
        end = now.endOf('year');
        break;
    }

    const filteredReports = expenseReports.filter(
      (r) => dayjs(r.paidAt).isBetween(start, end, 'day', '[]')
    );

    for (const report of filteredReports) {
      data[report.categoryId] = (data[report.categoryId] || 0) + report.totalAmount;
    }

    const total = Object.values(data).reduce((sum, v) => sum + v, 0);
    
    return Object.entries(data).map(([categoryId, amount]) => {
      const category = categories.find(c => c.id === categoryId);
      return {
        categoryId,
        categoryName: category?.name || '其他',
        amount,
        percentage: total > 0 ? amount / total : 0,
      };
    }).sort((a, b) => b.amount - a.amount);
  }, [expenseReports, categories, pieChartTimeRange]);

  const departmentExpenseData = useMemo((): DepartmentExpenseDetail[] => {
    const data: Record<string, { used: number; budget: number }> = {};
    
    const now = dayjs();
    const start = now.startOf('year');
    const end = now.endOf('year');

    const yearReports = expenseReports.filter(
      (r) => dayjs(r.paidAt).isBetween(start, end, 'day', '[]')
    );

    for (const report of yearReports) {
      if (!data[report.departmentId]) {
        const budget = budgets.find(b => b.departmentId === report.departmentId && b.year === now.year());
        data[report.departmentId] = {
          used: 0,
          budget: budget?.totalAmount || 0,
        };
      }
      data[report.departmentId].used += report.totalAmount;
    }

    for (const budget of budgets) {
      if (budget.year === now.year() && !data[budget.departmentId]) {
        data[budget.departmentId] = {
          used: 0,
          budget: budget.totalAmount,
        };
      }
    }

    return Object.entries(data).map(([departmentId, values]) => {
      const dept = departments.find(d => d.id === departmentId);
      const usageRate = values.budget > 0 ? values.used / values.budget : 0;
      const isOverBudget = usageRate > 1;
      const overAmount = isOverBudget ? values.used - values.budget : 0;
      const overRate = isOverBudget ? (values.used - values.budget) / values.budget : 0;
      
      return {
        id: departmentId,
        departmentId,
        departmentName: dept?.name || '未知部门',
        budgetAmount: values.budget,
        usedAmount: values.used,
        remainingAmount: values.budget - values.used,
        usageRate,
        isOverBudget,
        overAmount,
        overRate,
      };
    }).sort((a, b) => b.usedAmount - a.usedAmount);
  }, [expenseReports, budgets, departments]);

  const trendData = useMemo(() => {
    const months = getMonthLabels(12);
    const actualAmounts: number[] = [];
    const budgetAmounts: number[] = [];

    const now = dayjs();
    const totalBudget = budgets
      .filter(b => b.year === now.year())
      .reduce((sum, b) => sum + b.totalAmount, 0);
    const monthlyBudget = totalBudget / 12;

    for (let i = 11; i >= 0; i--) {
      const monthStart = now.subtract(i, 'month').startOf('month');
      const monthEnd = now.subtract(i, 'month').endOf('month');
      
      const monthReports = expenseReports.filter(
        (r) => dayjs(r.paidAt).isBetween(monthStart, monthEnd, 'day', '[]')
      );
      
      const deptFilteredReports = selectedDepartment
        ? monthReports.filter(r => r.departmentId === selectedDepartment)
        : monthReports;
      
      actualAmounts.push(deptFilteredReports.reduce((sum, r) => sum + r.totalAmount, 0));
      budgetAmounts.push(monthlyBudget);
    }

    return { months, actualAmounts, budgetAmounts };
  }, [expenseReports, budgets, selectedDepartment]);

  const pieChartOption = useMemo(() => {
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316'];
    
    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#1e293b' },
        formatter: (params: any) => {
          return `
            <div class="font-medium">${params.name}</div>
            <div class="mt-1">金额: ${formatCurrency(params.value)}</div>
            <div>占比: ${(params.percent).toFixed(1)}%</div>
          `;
        },
      },
      legend: {
        orient: 'vertical',
        right: 10,
        top: 'center',
        itemWidth: 12,
        itemHeight: 12,
        textStyle: { color: '#64748b', fontSize: 12 },
        formatter: (name: string) => {
          const item = categoryData.find(d => d.categoryName === name);
          return `${name}  ${formatCurrency(item?.amount || 0)}`;
        },
      },
      color: colors,
      series: [
        {
          name: '费用构成',
          type: 'pie',
          radius: ['45%', '70%'],
          center: ['35%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: {
            show: false,
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 14,
              fontWeight: 'bold',
            },
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.2)',
            },
          },
          labelLine: {
            show: false,
          },
          data: categoryData.map(d => ({
            name: d.categoryName,
            value: d.amount,
          })),
        },
      ],
    };
  }, [categoryData]);

  const departmentRankChartOption = useMemo(() => {
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#1e293b' },
        axisPointer: {
          type: 'shadow',
        },
        formatter: (params: any) => {
          const param = params[0];
          return `
            <div class="font-medium">${param.name}</div>
            <div class="mt-1">费用总额: ${formatCurrency(param.value)}</div>
          `;
        },
      },
      grid: {
        left: 100,
        right: 30,
        top: 20,
        bottom: 20,
      },
      xAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          formatter: (value: number) => `¥${(value / 1000).toFixed(0)}k`,
        },
      },
      yAxis: {
        type: 'category',
        data: departmentExpenseData.map(d => d.departmentName),
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisTick: { show: false },
        axisLabel: { color: '#64748b' },
      },
      series: [
        {
          name: '费用总额',
          type: 'bar',
          barWidth: 20,
          itemStyle: {
            borderRadius: [0, 4, 4, 0],
            color: (params: any) => {
              const dept = departmentExpenseData[params.dataIndex];
              return dept?.isOverBudget ? '#ef4444' : '#3b82f6';
            },
          },
          data: departmentExpenseData.map(d => d.usedAmount),
        },
      ],
    };
  }, [departmentExpenseData]);

  const budgetComparisonChartOption = useMemo(() => {
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#1e293b' },
        axisPointer: {
          type: 'shadow',
        },
        formatter: (params: any) => {
          let html = `<div class="font-medium">${params[0].name}</div>`;
          params.forEach((p: any) => {
            html += `<div class="flex items-center gap-2 mt-1">
              <span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>
              <span>${p.seriesName}: ${formatCurrency(p.value)}</span>
            </div>`;
          });
          const dept = departmentExpenseData.find(d => d.departmentName === params[0].name);
          if (dept?.isOverBudget) {
            html += `<div class="mt-2 text-red-500 font-medium">
              超支: ${formatCurrency(dept.overAmount)} (${formatPercent(dept.overRate)})
            </div>`;
          }
          return html;
        },
      },
      legend: {
        data: ['预算金额', '实际使用'],
        top: 0,
        textStyle: { color: '#64748b' },
      },
      grid: {
        left: 100,
        right: 30,
        top: 40,
        bottom: 20,
      },
      xAxis: {
        type: 'category',
        data: departmentExpenseData.map(d => d.departmentName),
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisTick: { show: false },
        axisLabel: { color: '#64748b', rotate: 30 },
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
          name: '预算金额',
          type: 'bar',
          barWidth: 16,
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: '#93c5fd',
          },
          data: departmentExpenseData.map(d => d.budgetAmount),
        },
        {
          name: '实际使用',
          type: 'bar',
          barWidth: 16,
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: (params: any) => {
              const dept = departmentExpenseData[params.dataIndex];
              return dept?.isOverBudget ? '#ef4444' : '#3b82f6';
            },
          },
          data: departmentExpenseData.map(d => d.usedAmount),
          markPoint: {
            symbol: 'pin',
            symbolSize: 40,
            itemStyle: {
              color: '#ef4444',
            },
            label: {
              show: true,
              formatter: '超支',
              color: '#fff',
              fontSize: 10,
            },
            data: departmentExpenseData
              .filter(d => d.isOverBudget)
              .map((_, i) => ({
                coord: [departmentExpenseData.findIndex(d => d.isOverBudget), null],
              })),
          },
        },
      ],
    };
  }, [departmentExpenseData]);

  const trendChartOption = useMemo(() => {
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
        data: trendData.months,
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
          data: trendData.actualAmounts,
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
          data: trendData.budgetAmounts,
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
  }, [trendData]);

  const userDetailColumns: ColumnsType<UserExpenseDetail> = [
    {
      title: '人员姓名',
      dataIndex: 'userName',
      key: 'userName',
      width: 150,
      render: (text, record) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-medium">
            {text?.charAt(0) || '-'}
          </div>
          <span className="font-medium text-gray-800">{text || '-'}</span>
        </div>
      ),
    },
    {
      title: '所属部门',
      dataIndex: 'departmentName',
      key: 'departmentName',
      width: 150,
    },
    {
      title: '报销单数',
      dataIndex: 'reportCount',
      key: 'reportCount',
      width: 120,
      align: 'right',
      render: (value) => <span className="font-mono">{value} 单</span>,
    },
    {
      title: '费用总额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 150,
      align: 'right',
      render: (value) => (
        <span className="font-mono font-semibold text-blue-600">{formatCurrency(value)}</span>
      ),
      sorter: (a, b) => a.totalAmount - b.totalAmount,
      defaultSortOrder: 'descend',
    },
  ];

  const handleViewDepartmentDetail = async (dept: DepartmentExpenseDetail) => {
    setSelectedDepartmentDetail(dept);
    setDetailLoading(true);
    
    try {
      const now = dayjs();
      const startDate = now.startOf('year').format('YYYY-MM-DD');
      const endDate = now.endOf('year').format('YYYY-MM-DD');
      
      const reports = await getExpenseReports({
        departmentId: dept.departmentId,
        startDate,
        endDate,
        status: 'paid',
      });
      
      const userMap: Record<string, UserExpenseDetail> = {};
      for (const report of reports) {
        if (!userMap[report.applicantId]) {
          const user = users.find(u => u.id === report.applicantId);
          const dept = departments.find(d => d.id === report.departmentId);
          userMap[report.applicantId] = {
            id: report.applicantId,
            userId: report.applicantId,
            userName: user?.name || '未知用户',
            departmentId: report.departmentId,
            departmentName: dept?.name || '未知部门',
            totalAmount: 0,
            reportCount: 0,
          };
        }
        userMap[report.applicantId].totalAmount += report.totalAmount;
        userMap[report.applicantId].reportCount++;
      }
      
      setUserExpenseDetails(Object.values(userMap));
      setDetailModalVisible(true);
    } catch (error) {
      console.error('Failed to load user expense details:', error);
      message.error('加载人员费用明细失败');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExportExcel = async () => {
    setExportLoading(true);
    setExportProgress(0);

    try {
      const progressInterval = setInterval(() => {
        setExportProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return prev;
          }
          return prev + 10;
        });
      }, 100);

      await new Promise(resolve => setTimeout(resolve, 500));

      const data = expenseReports.map(r => ({
        '报销单号': r.reportNo,
        '申请人': r.applicantName || '-',
        '所属部门': r.departmentName || '-',
        '费用大类': r.categoryName || '-',
        '报销金额': r.totalAmount,
        '报销日期': formatDate(r.expenseDate),
        '状态': EXPENSE_STATUS_LABELS[r.status],
        '项目': r.projectId ? (r as any).projectName || '-' : '-',
        '描述': r.description || '-',
        '提交时间': formatDateTime(r.submittedAt),
        '付款时间': formatDateTime(r.paidAt),
      }));

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, '费用明细');

      ws['!cols'] = [
        { wch: 18 },
        { wch: 12 },
        { wch: 15 },
        { wch: 15 },
        { wch: 12 },
        { wch: 12 },
        { wch: 10 },
        { wch: 15 },
        { wch: 30 },
        { wch: 20 },
        { wch: 20 },
      ];

      const dateStr = dateRange?.[0] && dateRange?.[1] 
        ? `${dateRange[0].format('YYYYMMDD')}-${dateRange[1].format('YYYYMMDD')}`
        : formatDate(new Date().toISOString());

      setExportProgress(100);
      await new Promise(resolve => setTimeout(resolve, 300));

      XLSX.writeFile(wb, `费用统计明细_${dateStr}.xlsx`);
      clearInterval(progressInterval);
      message.success('导出成功');
    } catch (error) {
      console.error('Export error:', error);
      message.error('导出失败');
    } finally {
      setTimeout(() => {
        setExportLoading(false);
        setExportProgress(0);
      }, 500);
    }
  };

  const handleExportPDF = async () => {
    setExportLoading(true);
    setExportProgress(0);

    try {
      const progressInterval = setInterval(() => {
        setExportProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return prev;
          }
          return prev + 10;
        });
      }, 100);

      await new Promise(resolve => setTimeout(resolve, 500));

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('预算执行报告', 140, 15, { align: 'center' });

      const now = dayjs();
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`生成时间: ${formatDateTime(new Date().toISOString())}`, 14, 22);
      doc.text(`报告年度: ${now.year()}年`, 14, 28);

      const totalBudget = departmentExpenseData.reduce((sum, d) => sum + d.budgetAmount, 0);
      const totalUsed = departmentExpenseData.reduce((sum, d) => sum + d.usedAmount, 0);
      const totalRemaining = totalBudget - totalUsed;
      const overallUsageRate = totalBudget > 0 ? totalUsed / totalBudget : 0;

      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('预算执行概览', 14, 38);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const summaryY = 45;
      doc.text(`总预算金额: ${formatCurrency(totalBudget)}`, 14, summaryY);
      doc.text(`实际使用: ${formatCurrency(totalUsed)}`, 80, summaryY);
      doc.text(`预算余额: ${formatCurrency(totalRemaining)}`, 150, summaryY);
      doc.text(`整体使用率: ${formatPercent(overallUsageRate)}`, 220, summaryY);

      const tableData = departmentExpenseData.map((d, index) => [
        index + 1,
        d.departmentName,
        formatCurrency(d.budgetAmount),
        formatCurrency(d.usedAmount),
        formatCurrency(d.remainingAmount),
        formatPercent(d.usageRate),
        d.isOverBudget ? '超支' : '正常',
      ]);

      autoTable(doc, {
        startY: 55,
        head: [['序号', '部门名称', '预算金额', '实际使用', '预算余额', '使用率', '状态']],
        body: tableData,
        theme: 'grid',
        styles: {
          fontSize: 9,
        },
        headStyles: {
          fillColor: [59, 130, 246],
          textColor: 255,
          fontSize: 10,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 15, halign: 'center' },
          2: { cellWidth: 35, halign: 'right', font: 'helvetica' },
          3: { cellWidth: 35, halign: 'right', font: 'helvetica' },
          4: { cellWidth: 35, halign: 'right', font: 'helvetica' },
          5: { cellWidth: 25, halign: 'right', font: 'helvetica' },
          6: { cellWidth: 20, halign: 'center' },
        },
      });

      const dateStr = dateRange?.[0] && dateRange?.[1] 
        ? `${dateRange[0].format('YYYYMMDD')}-${dateRange[1].format('YYYYMMDD')}`
        : formatDate(new Date().toISOString());

      setExportProgress(100);
      await new Promise(resolve => setTimeout(resolve, 300));

      doc.save(`预算执行报告_${dateStr}.pdf`);
      clearInterval(progressInterval);
      message.success('导出成功');
    } catch (error) {
      console.error('Export error:', error);
      message.error('导出失败');
    } finally {
      setTimeout(() => {
        setExportLoading(false);
        setExportProgress(0);
      }, 500);
    }
  };

  const exportMenuItems: MenuProps['items'] = [
    {
      key: 'excel',
      label: (
        <div className="flex items-center gap-2">
          <span>📊</span>
          <span>导出费用明细（Excel）</span>
        </div>
      ),
      onClick: handleExportExcel,
    },
    {
      key: 'pdf',
      label: (
        <div className="flex items-center gap-2">
          <span>📄</span>
          <span>导出预算执行报告（PDF）</span>
        </div>
      ),
      onClick: handleExportPDF,
    },
  ];

  const handleRefresh = () => {
    loadExpenseReports();
  };

  const StatCard: React.FC<{
    title: string;
    value: string;
    delta?: number;
    deltaText?: string;
    icon: React.ReactNode;
    color: string;
    gradientFrom: string;
    gradientTo: string;
  }> = ({ title, value, delta, deltaText, icon, color, gradientFrom, gradientTo }) => (
    <Card className="stat-card hover:shadow-lg transition-all duration-300 group overflow-hidden">
      <div 
        className="absolute inset-0 opacity-5"
        style={{
          background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
        }}
      />
      <div className="relative z-10">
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
                <span>{formatPercent(Math.abs(delta))}</span>
                {deltaText && <span className="text-gray-400 font-normal ml-1">{deltaText}</span>}
              </p>
            )}
          </div>
          <div
            className={`w-14 h-14 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}
            style={{ 
              background: `linear-gradient(135deg, ${gradientFrom}20, ${gradientTo}20)`,
              color,
            }}
          >
            {icon}
          </div>
        </div>
      </div>
    </Card>
  );

  if (loading && !expenseReports.length) {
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
          <h1 className="text-2xl font-bold text-gray-800">费用统计</h1>
          <p className="text-gray-500 mt-1">多维度分析费用数据，助力决策</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            icon={<RefreshCw className="w-4 h-4" />}
            size="large"
            onClick={handleRefresh}
          >
            刷新
          </Button>
          <Dropdown menu={{ items: exportMenuItems }} placement="bottomRight">
            <Button
              type="primary"
              icon={exportLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              size="large"
              loading={exportLoading}
              className="h-10"
            >
              {exportLoading ? `导出中 ${exportProgress}%` : '导出数据'}
            </Button>
          </Dropdown>
        </div>
      </div>

      <Card className="card">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-5 h-5 text-gray-500" />
          <h3 className="font-semibold text-gray-800">筛选条件</h3>
        </div>
        <Row gutter={[16, 16]} align="bottom">
          <Col xs={24} sm={12} md={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              时间范围类型
            </label>
            <Select
              value={timeRangeType}
              onChange={handleTimeRangeTypeChange}
              style={{ width: '100%' }}
              size="large"
            >
              <Option value="month">月度</Option>
              <Option value="quarter">季度</Option>
              <Option value="year">年度</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              选择日期范围
            </label>
            <RangePicker
              value={dateRange}
              onChange={setDateRange}
              style={{ width: '100%' }}
              size="large"
            />
          </Col>
          <Col xs={24} sm={12} md={5}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              部门筛选
            </label>
            <Select
              showSearch
              placeholder="全部部门"
              allowClear
              style={{ width: '100%' }}
              size="large"
              value={selectedDepartment || undefined}
              onChange={setSelectedDepartment}
            >
              {departments.map(dept => (
                <Option key={dept.id} value={dept.id}>
                  {dept.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={5}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              费用类别
            </label>
            <Select
              showSearch
              placeholder="全部类别"
              allowClear
              style={{ width: '100%' }}
              size="large"
              value={selectedCategory || undefined}
              onChange={setSelectedCategory}
            >
              {categories.map(cat => (
                <Option key={cat.id} value={cat.id}>
                  {cat.name}
                </Option>
              ))}
            </Select>
          </Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="本月报销总额"
            value={formatCurrency(overviewStats.monthTotal)}
            delta={overviewStats.monthGrowthRate}
            deltaText="环比上月"
            icon={<Wallet className="w-7 h-7" />}
            color={overviewStats.getStatColor(overviewStats.monthGrowthRate, 'growth')}
            gradientFrom="#10b981"
            gradientTo="#059669"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="本月预算使用率"
            value={formatPercent(overviewStats.monthlyBudgetUsage)}
            icon={<PieChartIcon className="w-7 h-7" />}
            color={overviewStats.getStatColor(overviewStats.monthlyBudgetUsage, 'budget')}
            gradientFrom="#3b82f6"
            gradientTo="#1d4ed8"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="环比增长率"
            value={formatPercent(Math.abs(overviewStats.monthGrowthRate))}
            delta={overviewStats.monthGrowthRate}
            icon={
              overviewStats.monthGrowthRate >= 0 
                ? <TrendingUp className="w-7 h-7" />
                : <TrendingDown className="w-7 h-7" />
            }
            color={overviewStats.getStatColor(overviewStats.monthGrowthRate, 'growth')}
            gradientFrom="#f59e0b"
            gradientTo="#d97706"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="平均审批时长"
            value={`${overviewStats.avgApprovalHours.toFixed(1)} 小时`}
            icon={<Clock className="w-7 h-7" />}
            color={overviewStats.getStatColor(overviewStats.avgApprovalHours, 'time')}
            gradientFrom="#8b5cf6"
            gradientTo="#7c3aed"
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card className="card h-full">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <PieChartIcon className="w-5 h-5 text-blue-600" />
                <h3 className="font-semibold text-gray-800 text-lg">费用构成分析</h3>
              </div>
              <Space.Compact>
                <Button
                  size="small"
                  type={pieChartTimeRange === 'month' ? 'primary' : 'default'}
                  onClick={() => setPieChartTimeRange('month')}
                >
                  月度
                </Button>
                <Button
                  size="small"
                  type={pieChartTimeRange === 'quarter' ? 'primary' : 'default'}
                  onClick={() => setPieChartTimeRange('quarter')}
                >
                  季度
                </Button>
                <Button
                  size="small"
                  type={pieChartTimeRange === 'year' ? 'primary' : 'default'}
                  onClick={() => setPieChartTimeRange('year')}
                >
                  年度
                </Button>
              </Space.Compact>
            </div>
            {categoryData.length === 0 ? (
              <div className="h-80 flex items-center justify-center">
                <Empty description="暂无数据" />
              </div>
            ) : (
              <div className="h-80">
                <ReactECharts option={pieChartOption} style={{ height: '100%' }} />
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card className="card h-full">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                <h3 className="font-semibold text-gray-800 text-lg">部门费用排名</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-blue-500"></span>
                <span className="text-sm text-gray-600">正常</span>
                <span className="w-3 h-3 rounded-full bg-red-500 ml-3"></span>
                <span className="text-sm text-gray-600">超支</span>
              </div>
            </div>
            {departmentExpenseData.length === 0 ? (
              <div className="h-80 flex items-center justify-center">
                <Empty description="暂无数据" />
              </div>
            ) : (
              <div className="h-80">
                <ReactECharts option={departmentRankChartOption} style={{ height: '100%' }} />
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <Card className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-800 text-lg">预算执行分析</h3>
          </div>
          <div className="flex items-center gap-2">
            <Tag color="success">
              <CheckCircle2 className="w-3 h-3 inline mr-1" />
              预算内 {departmentExpenseData.filter(d => !d.isOverBudget).length} 个
            </Tag>
            <Tag color="error">
              <XCircle className="w-3 h-3 inline mr-1" />
              超支 {departmentExpenseData.filter(d => d.isOverBudget).length} 个
            </Tag>
          </div>
        </div>
        {departmentExpenseData.length === 0 ? (
          <div className="h-80 flex items-center justify-center">
            <Empty description="暂无数据" />
          </div>
        ) : (
          <>
            <div className="h-80 mb-6">
              <ReactECharts option={budgetComparisonChartOption} style={{ height: '100%' }} />
            </div>
            <Row gutter={[16, 16]}>
              {departmentExpenseData.slice(0, 4).map(dept => (
                <Col xs={24} sm={12} lg={6} key={dept.id}>
                  <Card
                    className={`card cursor-pointer hover:shadow-md transition-all duration-300 ${
                      dept.isOverBudget ? 'border-red-300' : ''
                    }`}
                    size="small"
                    onClick={() => handleViewDepartmentDetail(dept)}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-gray-500" />
                        <span className="font-medium text-gray-800">{dept.departmentName}</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">预算金额</span>
                        <span className="font-mono">{formatCurrency(dept.budgetAmount)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">实际使用</span>
                        <span className={`font-mono font-semibold ${dept.isOverBudget ? 'text-red-600' : 'text-blue-600'}`}>
                          {formatCurrency(dept.usedAmount)}
                        </span>
                      </div>
                      {dept.isOverBudget && (
                        <div className="flex justify-between text-sm">
                          <span className="text-red-500 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            超支金额
                          </span>
                          <span className="font-mono font-semibold text-red-600">
                            +{formatCurrency(dept.overAmount)}
                          </span>
                        </div>
                      )}
                      <div className="pt-2">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-gray-500">使用率</span>
                          <span
                            className="text-xs font-semibold font-mono"
                            style={{ color: getBudgetStatusColor(dept.usageRate) }}
                          >
                            {formatPercent(dept.usageRate)}
                          </span>
                        </div>
                        <Progress
                          percent={Math.min(dept.usageRate * 100, 100)}
                          showInfo={false}
                          strokeColor={getBudgetStatusColor(dept.usageRate)}
                          trailColor="#f1f5f9"
                          size="small"
                        />
                      </div>
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          </>
        )}
      </Card>

      <Card className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <LineChart className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-800 text-lg">报销趋势分析</h3>
          </div>
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-gray-500" />
            <Select
              showSearch
              placeholder="全部部门"
              allowClear
              style={{ width: 180 }}
              size="small"
              value={selectedDepartment || undefined}
              onChange={setSelectedDepartment}
            >
              {departments.map(dept => (
                <Option key={dept.id} value={dept.id}>
                  {dept.name}
                </Option>
              ))}
            </Select>
          </div>
        </div>
        <div className="h-80">
          <ReactECharts option={trendChartOption} style={{ height: '100%' }} />
        </div>
      </Card>

      <Modal
        title={
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span>{selectedDepartmentDetail?.departmentName} - 人员费用明细</span>
          </div>
        }
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={null}
        width={800}
      >
        <div className="mb-4 p-4 bg-gray-50 rounded-lg">
          <Row gutter={[16, 16]}>
            <Col span={8}>
              <p className="text-sm text-gray-500 mb-1">预算金额</p>
              <p className="text-xl font-bold font-mono text-gray-800">
                {formatCurrency(selectedDepartmentDetail?.budgetAmount || 0)}
              </p>
            </Col>
            <Col span={8}>
              <p className="text-sm text-gray-500 mb-1">实际使用</p>
              <p className={`text-xl font-bold font-mono ${selectedDepartmentDetail?.isOverBudget ? 'text-red-600' : 'text-blue-600'}`}>
                {formatCurrency(selectedDepartmentDetail?.usedAmount || 0)}
              </p>
            </Col>
            <Col span={8}>
              <p className="text-sm text-gray-500 mb-1">使用率</p>
              <p
                className="text-xl font-bold font-mono"
                style={{ color: getBudgetStatusColor(selectedDepartmentDetail?.usageRate || 0) }}
              >
                {formatPercent(selectedDepartmentDetail?.usageRate || 0)}
              </p>
            </Col>
          </Row>
        </div>
        <Table
          columns={userDetailColumns}
          dataSource={userExpenseDetails}
          rowKey="id"
          loading={detailLoading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
          locale={{
            emptyText: <Empty description="暂无人员费用数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />,
          }}
        />
      </Modal>
    </div>
  );
};

export default Statistics;
