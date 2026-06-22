import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Card,
  Table,
  Tag,
  Progress,
  Drawer,
  Modal,
  Button,
  Row,
  Col,
  Select,
  Input,
  Space,
  Empty,
  Tooltip,
  message,
  List,
  Avatar,
  Descriptions,
  Statistic,
  Spin,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import {
  AlertTriangle,
  CheckCircle,
  TrendingDown,
  TrendingUp,
  Eye,
  CheckCheck,
  Filter,
  Search,
  Flame,
  BarChart3,
  ThumbsUp,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import {
  getBudgetVarianceAnalyses,
  getDepartments,
  getExpenseCategories,
  getBudgets,
  getExpenseReports,
  markVarianceAnalysisRead,
  markAllVarianceAnalysesRead,
} from '../../db/operations';
import {
  formatCurrency,
  formatPercent,
} from '../../utils/format';
import {
  formatDate,
} from '../../utils/date';
import {
  BUDGET_DIMENSION_TYPE_LABELS,
  VARIANCE_SUGGESTION_TYPE_LABELS,
  VARIANCE_SUGGESTION_TYPE_COLORS,
  ROUTER_PATHS,
} from '../../utils/constants';
import type {
  BudgetVarianceAnalysis,
  Department,
  ExpenseCategory,
  ExpenseReportWithDetails,
} from '../../types';

const { Option } = Select;

interface HeatmapCell {
  departmentId: string;
  departmentName: string;
  categoryId: string;
  categoryName: string;
  usedAmount: number;
  budgetAmount: number;
  usageRate: number;
  reports: ExpenseReportWithDetails[];
}

interface HeatmapDetailModalData {
  cell: HeatmapCell | null;
  reports: ExpenseReportWithDetails[];
  loading: boolean;
}

const BudgetVariance: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [varianceList, setVarianceList] = useState<BudgetVarianceAnalysis[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);

  const [dimensionType, setDimensionType] = useState<string>('');
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState<BudgetVarianceAnalysis | null>(null);

  const [heatmapData, setHeatmapData] = useState<HeatmapCell[]>([]);
  const [heatmapLoading, setHeatmapLoading] = useState(true);
  const [heatmapDetailModal, setHeatmapDetailModal] = useState<HeatmapDetailModalData>({
    cell: null,
    reports: [],
    loading: false,
  });

  useEffect(() => {
    loadBaseData();
  }, []);

  useEffect(() => {
    loadVarianceList();
  }, [dimensionType]);

  useEffect(() => {
    loadHeatmapData();
  }, [departments, categories]);

  const loadBaseData = async () => {
    try {
      const [depts, cats] = await Promise.all([
        getDepartments(),
        getExpenseCategories(),
      ]);
      setDepartments(depts);
      setCategories(cats);
    } catch (error) {
      console.error('Failed to load base data:', error);
      message.error('加载基础数据失败');
    }
  };

  const loadVarianceList = async () => {
    setLoading(true);
    try {
      const filters: { dimensionType?: string } = {};
      if (dimensionType) {
        filters.dimensionType = dimensionType;
      }
      const list = await getBudgetVarianceAnalyses(filters);
      setVarianceList(list);
    } catch (error) {
      console.error('Failed to load variance list:', error);
      message.error('加载偏差分析列表失败');
    } finally {
      setLoading(false);
    }
  };

  const loadHeatmapData = async () => {
    if (departments.length === 0 || categories.length === 0) return;

    setHeatmapLoading(true);
    try {
      const currentYear = dayjs().year();
      const [budgets, reports] = await Promise.all([
        getBudgets(currentYear),
        getExpenseReports({ status: 'paid' }),
      ]);

      const cells: HeatmapCell[] = [];

      for (const dept of departments) {
        const deptBudget = budgets.find(b => b.departmentId === dept.id);
        const deptTotalBudget = deptBudget?.totalAmount || 0;

        for (const cat of categories) {
          const categoryReports = reports.filter(
            r => r.departmentId === dept.id && r.categoryId === cat.id
          );
          const usedAmount = categoryReports.reduce((sum, r) => sum + r.totalAmount, 0);
          const budgetShare = deptTotalBudget > 0
            ? deptTotalBudget / categories.length
            : 0;
          const usageRate = budgetShare > 0 ? usedAmount / budgetShare : 0;

          cells.push({
            departmentId: dept.id,
            departmentName: dept.name,
            categoryId: cat.id,
            categoryName: cat.name,
            usedAmount,
            budgetAmount: budgetShare,
            usageRate,
            reports: categoryReports,
          });
        }
      }

      setHeatmapData(cells);
    } catch (error) {
      console.error('Failed to load heatmap data:', error);
      message.error('加载热力图数据失败');
    } finally {
      setHeatmapLoading(false);
    }
  };

  const stats = useMemo(() => {
    const severeCount = varianceList.filter(v => Math.abs(v.varianceRate) > 0.2).length;
    const mildCount = varianceList.filter(v => Math.abs(v.varianceRate) > 0.1 && Math.abs(v.varianceRate) <= 0.2).length;
    const normalCount = varianceList.filter(v => Math.abs(v.varianceRate) <= 0.1).length;
    const unreadCount = varianceList.filter(v => !v.isRead).length;
    return { severeCount, mildCount, normalCount, unreadCount };
  }, [varianceList]);

  const filteredList = useMemo(() => {
    let result = [...varianceList];
    if (searchKeyword) {
      const kw = searchKeyword.toLowerCase();
      result = result.filter(v =>
        v.dimensionName?.toLowerCase().includes(kw)
      );
    }
    return result;
  }, [varianceList, searchKeyword]);

  const handleViewDetail = async (record: BudgetVarianceAnalysis) => {
    if (!record.isRead) {
      try {
        await markVarianceAnalysisRead(record.id);
        setVarianceList(prev => prev.map(v =>
          v.id === record.id ? { ...v, isRead: true } : v
        ));
      } catch (error) {
        console.error('Failed to mark as read:', error);
      }
    }
    setSelectedAnalysis(record);
    setDetailDrawerVisible(true);
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllVarianceAnalysesRead();
      setVarianceList(prev => prev.map(v => ({ ...v, isRead: true })));
      message.success('已全部标记为已读');
    } catch (error) {
      console.error('Failed to mark all as read:', error);
      message.error('操作失败');
    }
  };

  const handleAdoptSuggestion = (suggestion: NonNullable<BudgetVarianceAnalysis['suggestions']>[number]) => {
    if (!suggestion?.suggestedAction) {
      message.warning('该方案没有可直接采纳的操作');
      return;
    }
    const { transferFrom, transferTo, amount } = suggestion.suggestedAction;
    const transferType = transferFrom?.dimensionType === 'department' ? 'department' : transferFrom?.dimensionType === 'category' ? 'category' : 'department';
    const params = new URLSearchParams({
      prefill: 'true',
      transferType: transferType,
      fromType: transferFrom?.dimensionType || '',
      fromId: transferFrom?.dimensionId || '',
      toType: transferTo?.dimensionType || '',
      toId: transferTo?.dimensionId || '',
      amount: amount?.toString() || '',
      reason: `${suggestion.type === 'balance' ? '预算平衡调剂' : suggestion.type === 'cut' ? '削减开支调剂' : '预算追加'} - ${selectedAnalysis?.dimensionName || ''}`,
    });
    navigate(`${ROUTER_PATHS.BUDGET_TRANSFER}?${params.toString()}`);
  };

  const handleHeatmapCellClick = async (cell: HeatmapCell) => {
    setHeatmapDetailModal({
      cell,
      reports: [],
      loading: true,
    });

    try {
      const reports = await getExpenseReports({
        departmentId: cell.departmentId,
        status: 'paid',
      });
      const filteredReports = reports.filter(r => r.categoryId === cell.categoryId);
      setHeatmapDetailModal({
        cell,
        reports: filteredReports,
        loading: false,
      });
    } catch (error) {
      console.error('Failed to load heatmap detail:', error);
      message.error('加载明细失败');
      setHeatmapDetailModal(prev => ({ ...prev, loading: false }));
    }
  };

  const variancePieOption = useMemo(() => {
    if (!selectedAnalysis?.varianceSources?.length) return {};
    const colors = ['#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f97316'];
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
      },
      color: colors,
      series: [
        {
          name: '偏差来源',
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
          data: selectedAnalysis.varianceSources.map(s => ({
            name: s.categoryName || '其他',
            value: s.amount,
          })),
        },
      ],
    };
  }, [selectedAnalysis]);

  const heatmapChartOption = useMemo(() => {
    if (departments.length === 0 || categories.length === 0) return {};

    const deptNames = departments.map(d => d.name);
    const catNames = categories.map(c => c.name);
    const data: [number, number, number][] = [];

    heatmapData.forEach(cell => {
      const deptIndex = deptNames.indexOf(cell.departmentName);
      const catIndex = catNames.indexOf(cell.categoryName);
      if (deptIndex >= 0 && catIndex >= 0) {
        data.push([catIndex, deptIndex, Math.round(cell.usageRate * 100)]);
      }
    });

    return {
      tooltip: {
        position: 'top',
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderColor: '#e2e8f0',
        borderWidth: 1,
        textStyle: { color: '#1e293b' },
        formatter: (params: any) => {
          const cell = heatmapData.find(
            c => c.departmentName === deptNames[params.value[1]] && c.categoryName === catNames[params.value[0]]
          );
          if (!cell) return '';
          const color = cell.usageRate > 0.85 ? '#ef4444' : cell.usageRate > 0.6 ? '#f59e0b' : '#10b981';
          return `
            <div class="font-medium">${cell.departmentName} - ${cell.categoryName}</div>
            <div class="mt-1">预算分配: ${formatCurrency(cell.budgetAmount)}</div>
            <div>已使用: ${formatCurrency(cell.usedAmount)}</div>
            <div style="color:${color};font-weight:600">使用率: ${formatPercent(cell.usageRate)}</div>
          `;
        },
      },
      grid: {
        left: 100,
        right: 50,
        top: 30,
        bottom: 80,
      },
      xAxis: {
        type: 'category',
        data: catNames,
        axisLabel: {
          color: '#64748b',
          rotate: 30,
          interval: 0,
        },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        splitArea: { show: true },
      },
      yAxis: {
        type: 'category',
        data: deptNames,
        axisLabel: { color: '#64748b' },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        splitArea: { show: true },
      },
      visualMap: {
        min: 0,
        max: 100,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 10,
        inRange: {
          color: ['#dcfce7', '#fef3c7', '#fee2e2'],
        },
        formatter: (value: number) => `${value}%`,
      },
      series: [
        {
          name: '使用率',
          type: 'heatmap',
          data,
          label: {
            show: true,
            color: '#1e293b',
            fontSize: 11,
            formatter: (params: any) => `${params.value[2]}%`,
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.3)',
            },
          },
        },
      ],
    };
  }, [departments, categories, heatmapData]);

  const varianceColumns: ColumnsType<BudgetVarianceAnalysis> = [
    {
      title: '维度名称',
      dataIndex: 'dimensionName',
      key: 'dimensionName',
      width: 160,
      render: (text, record) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-gray-800">{text || '-'}</span>
          {!record.isRead && <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />}
        </div>
      ),
    },
    {
      title: '维度类型',
      dataIndex: 'dimensionType',
      key: 'dimensionType',
      width: 100,
      render: (type) => (
        <Tag color="blue">{BUDGET_DIMENSION_TYPE_LABELS[type] || type}</Tag>
      ),
    },
    {
      title: '预算总额',
      dataIndex: 'totalBudget',
      key: 'totalBudget',
      width: 130,
      align: 'right',
      render: (value) => <span className="font-mono">{formatCurrency(value)}</span>,
    },
    {
      title: '已使用',
      dataIndex: 'usedAmount',
      key: 'usedAmount',
      width: 130,
      align: 'right',
      render: (value) => <span className="font-mono text-emerald-600 font-semibold">{formatCurrency(value)}</span>,
    },
    {
      title: '剩余金额',
      dataIndex: 'remainingAmount',
      key: 'remainingAmount',
      width: 130,
      align: 'right',
      render: (value, record) => {
        const remaining = record.totalBudget - record.usedAmount;
        return (
          <span className={`font-mono font-semibold ${remaining < 0 ? 'text-red-600' : 'text-blue-600'}`}>
            {formatCurrency(remaining)}
          </span>
        );
      },
    },
    {
      title: '消耗速率',
      dataIndex: 'consumptionRate',
      key: 'consumptionRate',
      width: 160,
      render: (value) => (
        <Progress
          percent={Math.round(value * 100)}
          size="small"
          strokeColor={value > 0.85 ? '#ef4444' : value > 0.6 ? '#f59e0b' : '#10b981'}
          trailColor="#f1f5f9"
        />
      ),
    },
    {
      title: '时间进度',
      dataIndex: 'timeProgressRate',
      key: 'timeProgressRate',
      width: 160,
      render: (value) => (
        <Progress
          percent={Math.round(value * 100)}
          size="small"
          strokeColor="#6366f1"
          trailColor="#f1f5f9"
        />
      ),
    },
    {
      title: '偏差率',
      dataIndex: 'varianceRate',
      key: 'varianceRate',
      width: 110,
      align: 'right',
      render: (value) => {
        const isPositive = value > 0;
        const color = isPositive ? '#ef4444' : '#10b981';
        return (
          <div className="flex items-center justify-end gap-1">
            {isPositive ? <TrendingUp className="w-4 h-4" style={{ color }} /> : <TrendingDown className="w-4 h-4" style={{ color }} />}
            <span className="font-mono font-bold" style={{ color }}>
              {isPositive ? '+' : ''}{formatPercent(value)}
            </span>
          </div>
        );
      },
    },
    {
      title: '预计超支日期',
      dataIndex: 'expectedOverrunDate',
      key: 'expectedOverrunDate',
      width: 130,
      render: (value) => {
        if (!value) return <span className="text-gray-400">-</span>;
        return (
          <Tooltip title="按当前消耗速率预计超支日期">
            <span className="text-red-600 font-medium flex items-center gap-1">
              <Flame className="w-4 h-4" />
              {formatDate(value)}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: '已读状态',
      key: 'readStatus',
      width: 80,
      render: (_, record) => (
        record.isRead
          ? <CheckCircle className="w-5 h-5 text-green-500" />
          : <AlertCircle className="w-5 h-5 text-red-500 animate-pulse" />
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          icon={<Eye className="w-4 h-4" />}
          onClick={() => handleViewDetail(record)}
        >
          查看详情
        </Button>
      ),
    },
  ];

  const getRowClassName = (record: BudgetVarianceAnalysis) => {
    if (Math.abs(record.varianceRate) > 0.1) {
      return record.varianceRate > 0 ? 'severe-variance-row' : 'mild-variance-row';
    }
    return '';
  };

  const StatCard: React.FC<{
    title: string;
    value: number;
    icon: React.ReactNode;
    bgColor: string;
    textColor: string;
    borderColor: string;
  }> = ({ title, value, icon, bgColor, textColor, borderColor }) => (
    <Card
      className={`stat-card hover:shadow-lg transition-all duration-300`}
      style={{
        background: bgColor,
        border: `1px solid ${borderColor}`,
      }}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium" style={{ color: textColor, opacity: 0.85 }}>{title}</p>
          <p className="text-3xl font-bold mt-2" style={{ color: textColor }}>{value}</p>
        </div>
        <div
          className="w-14 h-14 rounded-xl flex items-center justify-center"
          style={{
            background: `${textColor}20`,
            color: textColor,
          }}
        >
          {icon}
        </div>
      </div>
    </Card>
  );

  const SuggestionCard: React.FC<{
    suggestion: NonNullable<BudgetVarianceAnalysis['suggestions']>[number];
    onAdopt?: () => void;
  }> = ({ suggestion, onAdopt }) => {
    const type = suggestion.type;
    const borderColorMap: Record<string, string> = {
      cut: '#ef4444',
      balance: '#3b82f6',
      expand: '#10b981',
    };
    const bgColorMap: Record<string, string> = {
      cut: '#fef2f2',
      balance: '#eff6ff',
      expand: '#f0fdf4',
    };
    const iconMap: Record<string, React.ReactNode> = {
      cut: <TrendingDown className="w-5 h-5" />,
      balance: <BarChart3 className="w-5 h-5" />,
      expand: <TrendingUp className="w-5 h-5" />,
    };

    return (
      <Card
        className="h-full suggestion-card"
        style={{
          border: `2px solid ${borderColorMap[type]}`,
          background: bgColorMap[type],
        }}
        size="small"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2" style={{ color: borderColorMap[type] }}>
            {iconMap[type]}
            <h4 className="font-bold text-lg">{VARIANCE_SUGGESTION_TYPE_LABELS[type] || suggestion.title}</h4>
          </div>

          <div>
            <p className="text-sm font-medium text-gray-700 mb-1">{suggestion.title}</p>
            <p className="text-sm text-gray-600 leading-relaxed">{suggestion.description}</p>
          </div>

          <div className="p-3 bg-white rounded-lg">
            <p className="text-xs text-gray-500 mb-1">预期影响</p>
            <p className="text-sm text-gray-800 font-medium">{suggestion.expectedImpact}</p>
          </div>

          {suggestion.riskWarning && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-amber-700 font-medium mb-1">风险提示</p>
                  <p className="text-sm text-amber-800">{suggestion.riskWarning}</p>
                </div>
              </div>
            </div>
          )}

          {type === 'balance' && (
            <Button
              type="primary"
              block
              icon={<ThumbsUp className="w-4 h-4" />}
              onClick={onAdopt}
              style={{ background: borderColorMap[type], borderColor: borderColorMap[type] }}
            >
              采纳此方案
            </Button>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <style>{`
        .severe-variance-row {
          background-color: #fef2f2 !important;
        }
        .severe-variance-row:hover > td {
          background-color: #fee2e2 !important;
        }
        .mild-variance-row {
          background-color: #fffbeb !important;
        }
        .mild-variance-row:hover > td {
          background-color: #fef3c7 !important;
        }
      `}</style>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">预算偏差分析</h1>
          <p className="text-gray-500">实时监控预算执行，智能预警风险</p>
        </div>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="严重偏差数"
            value={stats.severeCount}
            icon={<AlertTriangle className="w-7 h-7" />}
            bgColor="linear-gradient(135deg, #fef2f2, #fee2e2)"
            textColor="#dc2626"
            borderColor="#fecaca"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="轻微偏差数"
            value={stats.mildCount}
            icon={<TrendingUp className="w-7 h-7" />}
            bgColor="linear-gradient(135deg, #fffbeb, #fef3c7)"
            textColor="#d97706"
            borderColor="#fde68a"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="正常执行数"
            value={stats.normalCount}
            icon={<CheckCircle className="w-7 h-7" />}
            bgColor="linear-gradient(135deg, #f0fdf4, #dcfce7)"
            textColor="#059669"
            borderColor="#bbf7d0"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            title="未读数"
            value={stats.unreadCount}
            icon={<AlertCircle className="w-7 h-7" />}
            bgColor="linear-gradient(135deg, #eff6ff, #dbeafe)"
            textColor="#2563eb"
            borderColor="#bfdbfe"
          />
        </Col>
      </Row>

      <Card className="card">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-gray-500" />
            <h3 className="font-semibold text-gray-800">筛选条件</h3>
          </div>
          <Space>
            <Button
              icon={<CheckCheck className="w-4 h-4" />}
              onClick={handleMarkAllRead}
              disabled={stats.unreadCount === 0}
            >
              批量已读
            </Button>
          </Space>
        </div>

        <Row gutter={[16, 16]} align="bottom">
          <Col xs={24} sm={12} md={6}>
            <label className="block text-sm font-medium text-gray-700 mb-1">维度类型</label>
            <Select
              placeholder="全部类型"
              allowClear
              style={{ width: '100%' }}
              size="large"
              value={dimensionType || undefined}
              onChange={(val) => setDimensionType(val || '')}
            >
              {Object.entries(BUDGET_DIMENSION_TYPE_LABELS).map(([key, label]) => (
                <Option key={key} value={key}>{label}</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <label className="block text-sm font-medium text-gray-700 mb-1">搜索</label>
            <Input
              size="large"
              placeholder="搜索维度名称..."
              prefix={<Search className="w-4 h-4 text-gray-400" />}
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              allowClear
            />
          </Col>
        </Row>
      </Card>

      <Card className="card">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold text-gray-800 text-lg">偏差分析列表</h3>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-100 border border-red-300"></span>
              <span className="text-gray-600">偏差率 {'>'} 10%</span>
            </div>
          </div>
        </div>

        <Table
          columns={varianceColumns}
          dataSource={filteredList}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1400 }}
          rowClassName={getRowClassName}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
            pageSizeOptions: ['10', '20', '50', '100'],
          }}
          locale={{
            emptyText: (
              <Empty description="暂无偏差分析数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ),
          }}
        />
      </Card>

      <Card className="card">
        <div className="flex items-center gap-2 mb-4">
          <Flame className="w-5 h-5 text-orange-500" />
          <h3 className="font-semibold text-gray-800 text-lg">预算消耗热力图</h3>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded" style={{ background: '#dcfce7' }}></span>
              <span className="text-gray-600">0-60%</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded" style={{ background: '#fef3c7' }}></span>
              <span className="text-gray-600">60-85%</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded" style={{ background: '#fee2e2' }}></span>
              <span className="text-gray-600">{'>'} 85%</span>
            </div>
          </div>
        </div>

        {heatmapLoading ? (
          <div className="h-96 flex items-center justify-center">
            <Spin size="large" />
          </div>
        ) : heatmapData.length === 0 ? (
          <div className="h-96 flex items-center justify-center">
            <Empty description="暂无热力图数据" />
          </div>
        ) : (
          <div
            className="h-96"
            onClick={(e) => {
              const chartDom = (e.currentTarget.querySelector('.echarts-for-react') as HTMLElement);
              if (!chartDom) return;
              const instance = (chartDom as any).getEchartsInstance?.();
              if (!instance) return;
              const point = [e.clientX, e.clientY];
              const gridPos = instance.convertFromPixel('grid', point);
              if (gridPos && Array.isArray(gridPos) && gridPos.length >= 2) {
                const catIndex = Math.round(gridPos[0]);
                const deptIndex = Math.round(gridPos[1]);
                const categories = instance.getOption().xAxis?.[0]?.data || [];
                const departments = instance.getOption().yAxis?.[0]?.data || [];
                const categoryName = categories[catIndex];
                const departmentName = departments[deptIndex];
                const cell = heatmapData.find(
                  c => c.departmentName === departmentName && c.categoryName === categoryName
                );
                if (cell) {
                  handleHeatmapCellClick(cell);
                }
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <ReactECharts option={heatmapChartOption} style={{ height: '100%', width: '100%' }} />
          </div>
        )}
      </Card>

      <Drawer
        title={
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <span>偏差分析详情</span>
          </div>
        }
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        width={900}
        bodyStyle={{ padding: 0 }}
      >
        {selectedAnalysis && (
          <div className="space-y-6">
            <div className="px-6 pt-6">
              <Descriptions
                bordered
                column={2}
                size="small"
                items={[
                  {
                    key: 'dimensionName',
                    label: '维度名称',
                    children: selectedAnalysis.dimensionName || '-',
                  },
                  {
                    key: 'dimensionType',
                    label: '维度类型',
                    children: (
                      <Tag color="blue">
                        {BUDGET_DIMENSION_TYPE_LABELS[selectedAnalysis.dimensionType] || selectedAnalysis.dimensionType}
                      </Tag>
                    ),
                  },
                  {
                    key: 'totalBudget',
                    label: '预算总额',
                    children: <span className="font-mono font-semibold">{formatCurrency(selectedAnalysis.totalBudget)}</span>,
                  },
                  {
                    key: 'usedAmount',
                    label: '已使用',
                    children: <span className="font-mono font-semibold text-emerald-600">{formatCurrency(selectedAnalysis.usedAmount)}</span>,
                  },
                  {
                    key: 'remainingAmount',
                    label: '剩余金额',
                    children: (
                      <span className={`font-mono font-semibold ${selectedAnalysis.remainingAmount < 0 ? 'text-red-600' : 'text-blue-600'}`}>
                        {formatCurrency(selectedAnalysis.remainingAmount)}
                      </span>
                    ),
                  },
                  {
                    key: 'varianceRate',
                    label: '偏差率',
                    children: (
                      <span
                        className="font-mono font-bold"
                        style={{ color: selectedAnalysis.varianceRate > 0 ? '#ef4444' : '#10b981' }}
                      >
                        {selectedAnalysis.varianceRate > 0 ? '+' : ''}{formatPercent(selectedAnalysis.varianceRate)}
                      </span>
                    ),
                  },
                  {
                    key: 'consumptionRate',
                    label: '消耗速率',
                    children: (
                      <Progress
                        percent={Math.round(selectedAnalysis.consumptionRate * 100)}
                        size="small"
                        style={{ width: 150 }}
                        strokeColor={selectedAnalysis.consumptionRate > 0.85 ? '#ef4444' : selectedAnalysis.consumptionRate > 0.6 ? '#f59e0b' : '#10b981'}
                      />
                    ),
                  },
                  {
                    key: 'timeProgressRate',
                    label: '时间进度',
                    children: (
                      <Progress
                        percent={Math.round(selectedAnalysis.timeProgressRate * 100)}
                        size="small"
                        style={{ width: 150 }}
                        strokeColor="#6366f1"
                      />
                    ),
                  },
                  {
                    key: 'expectedOverrunDate',
                    label: '预计超支日期',
                    children: selectedAnalysis.expectedOverrunDate
                      ? <span className="text-red-600 font-medium">{formatDate(selectedAnalysis.expectedOverrunDate)}</span>
                      : <span className="text-gray-400">-</span>,
                    span: 2,
                  },
                ]}
              />
            </div>

            <div className="px-6">
              <Card size="small" className="card">
                <div className="flex items-center gap-2 mb-4">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  <h4 className="font-semibold text-gray-800">偏差来源分析</h4>
                </div>
                {selectedAnalysis.varianceSources?.length ? (
                  <div className="h-64">
                    <ReactECharts option={variancePieOption} style={{ height: '100%' }} />
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center">
                    <Empty description="暂无偏差来源数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  </div>
                )}
              </Card>
            </div>

            <div className="px-6">
              <Card size="small" className="card">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="w-5 h-5 text-red-500" />
                  <h4 className="font-semibold text-gray-800">消费排行榜</h4>
                </div>
                {selectedAnalysis.topSpenders?.length ? (
                  <List
                    dataSource={selectedAnalysis.topSpenders}
                    renderItem={(spender, index) => (
                      <List.Item className="border-b border-gray-100 py-3 last:border-0">
                        <div className="flex items-center gap-4 w-full">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white text-sm ${
                            index === 0 ? 'bg-yellow-500' :
                            index === 1 ? 'bg-gray-400' :
                            index === 2 ? 'bg-amber-600' : 'bg-gray-300'
                          }`}>
                            {index + 1}
                          </div>
                          <Avatar
                            size={40}
                            style={{
                              backgroundColor: `hsl(${(index * 50) % 360}, 70%, 60%)`,
                              fontSize: 14,
                            }}
                          >
                            {spender.userName?.charAt(0) || '?'}
                          </Avatar>
                          <div className="flex-1">
                            <p className="font-medium text-gray-800">{spender.userName || '未知用户'}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold font-mono text-red-600">
                              {formatCurrency(spender.amount)}
                            </p>
                          </div>
                        </div>
                      </List.Item>
                    )}
                  />
                ) : (
                  <div className="h-40 flex items-center justify-center">
                    <Empty description="暂无消费排行数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  </div>
                )}
              </Card>
            </div>

            {selectedAnalysis.suggestions?.length ? (
              <div className="px-6 pb-6">
                <div className="flex items-center gap-2 mb-4">
                  <ThumbsUp className="w-5 h-5 text-green-500" />
                  <h4 className="font-semibold text-gray-800 text-lg">智能建议方案</h4>
                </div>
                <Row gutter={[16, 16]}>
                  {selectedAnalysis.suggestions.map((suggestion, idx) => (
                    <Col xs={24} md={8} key={idx}>
                      <SuggestionCard
                        suggestion={suggestion}
                        onAdopt={() => handleAdoptSuggestion(suggestion)}
                      />
                    </Col>
                  ))}
                </Row>
              </div>
            ) : null}
          </div>
        )}
      </Drawer>

      <Modal
        title={
          heatmapDetailModal.cell ? (
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-600" />
              <span>{heatmapDetailModal.cell.departmentName} - {heatmapDetailModal.cell.categoryName}</span>
            </div>
          ) : '报销明细'
        }
        open={!!heatmapDetailModal.cell}
        onCancel={() => setHeatmapDetailModal({ cell: null, reports: [], loading: false })}
        footer={null}
        width={800}
      >
        {heatmapDetailModal.cell && (
          <div>
            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <Row gutter={[16, 16]}>
                <Col span={8}>
                  <Statistic
                    title="预算分配"
                    value={heatmapDetailModal.cell.budgetAmount}
                    precision={2}
                    prefix="¥"
                    valueStyle={{ fontSize: 18 }}
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title="已使用金额"
                    value={heatmapDetailModal.cell.usedAmount}
                    precision={2}
                    prefix="¥"
                    valueStyle={{ fontSize: 18, color: '#10b981' }}
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title="使用率"
                    value={heatmapDetailModal.cell.usageRate * 100}
                    precision={1}
                    suffix="%"
                    valueStyle={{
                      fontSize: 18,
                      color: heatmapDetailModal.cell.usageRate > 0.85 ? '#ef4444' : heatmapDetailModal.cell.usageRate > 0.6 ? '#f59e0b' : '#10b981',
                    }}
                  />
                </Col>
              </Row>
            </div>

            {heatmapDetailModal.loading ? (
              <div className="h-60 flex items-center justify-center">
                <Spin size="large" />
              </div>
            ) : heatmapDetailModal.reports.length === 0 ? (
              <div className="h-60 flex items-center justify-center">
                <Empty description="该维度暂无报销记录" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              </div>
            ) : (
              <List
                dataSource={heatmapDetailModal.reports}
                renderItem={(report) => (
                  <List.Item className="border-b border-gray-100 py-3 last:border-0">
                    <div className="flex items-center justify-between w-full gap-4">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                          <FileText className="w-5 h-5 text-blue-600" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-gray-800 truncate">{report.reportNo}</p>
                          <p className="text-sm text-gray-500 truncate">
                            {report.applicantName} · {formatDate(report.expenseDate)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-mono font-bold text-gray-800">{formatCurrency(report.totalAmount)}</p>
                        <Tag color="success" className="mt-1">已付款</Tag>
                      </div>
                    </div>
                  </List.Item>
                )}
                style={{ maxHeight: 400, overflow: 'auto' }}
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default BudgetVariance;
