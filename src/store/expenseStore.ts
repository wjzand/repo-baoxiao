import { create } from 'zustand';
import type { ExpenseReport, ExpenseReportWithDetails, ExpenseItem, ExpenseStatus } from '../types';
import {
  getExpenseReports,
  getExpenseReportById,
  createExpenseReport,
  updateExpenseReport,
  deleteExpenseReport,
  submitExpenseReport,
  approveReport,
  rejectReport,
  confirmPayment,
  transferApproval,
} from '../db/operations';
import { generateReportNo } from '../utils/format';

interface ExpenseFilters {
  status?: ExpenseStatus | 'all';
  startDate?: string;
  endDate?: string;
  keyword?: string;
  applicantId?: string;
  departmentId?: string;
}

interface ExpenseState {
  reports: ExpenseReportWithDetails[];
  currentReport: ExpenseReportWithDetails | null;
  loading: boolean;
  filters: ExpenseFilters;
  pagination: {
    current: number;
    pageSize: number;
    total: number;
  };

  loadReports: (filters?: ExpenseFilters) => Promise<void>;
  loadReport: (id: string) => Promise<ExpenseReportWithDetails | null>;
  setFilters: (filters: Partial<ExpenseFilters>) => void;
  setPagination: (pagination: Partial<{ current: number; pageSize: number }>) => void;
  clearCurrentReport: () => void;

  createReport: (
    report: Omit<ExpenseReport, 'id' | 'reportNo' | 'createdAt' | 'updatedAt'>,
    items: Omit<ExpenseItem, 'id' | 'reportId' | 'createdAt'>[]
  ) => Promise<ExpenseReport | null>;

  updateReport: (
    id: string,
    updates: Partial<ExpenseReport>,
    items?: Omit<ExpenseItem, 'id' | 'reportId' | 'createdAt'>[]
  ) => Promise<boolean>;

  deleteReport: (id: string) => Promise<boolean>;
  submitReport: (id: string) => Promise<boolean>;
  approveReport: (reportId: string, approverId: string, opinion?: string) => Promise<boolean>;
  rejectReport: (reportId: string, approverId: string, opinion: string) => Promise<boolean>;
  confirmPayment: (reportId: string, paymentMethod: string, transactionNo: string) => Promise<boolean>;
  transferApproval: (reportId: string, approverId: string, targetUserId: string, opinion?: string) => Promise<boolean>;

  generateNewReportNo: () => string;
}

export const useExpenseStore = create<ExpenseState>((set, get) => ({
  reports: [],
  currentReport: null,
  loading: false,
  filters: {
    status: 'all',
  },
  pagination: {
    current: 1,
    pageSize: 20,
    total: 0,
  },

  loadReports: async (filters?: ExpenseFilters) => {
    set({ loading: true });
    try {
      const mergedFilters = { ...get().filters, ...filters };
      const dbFilters: any = {};
      
      if (mergedFilters.status && mergedFilters.status !== 'all') {
        dbFilters.status = mergedFilters.status;
      }
      if (mergedFilters.startDate) dbFilters.startDate = mergedFilters.startDate;
      if (mergedFilters.endDate) dbFilters.endDate = mergedFilters.endDate;
      if (mergedFilters.keyword) dbFilters.keyword = mergedFilters.keyword;
      if (mergedFilters.applicantId) dbFilters.applicantId = mergedFilters.applicantId;
      if (mergedFilters.departmentId) dbFilters.departmentId = mergedFilters.departmentId;

      const reports = await getExpenseReports(dbFilters);
      set({
        reports,
        filters: mergedFilters,
        pagination: { ...get().pagination, total: reports.length },
        loading: false,
      });
    } catch (error) {
      console.error('Failed to load reports:', error);
      set({ loading: false });
    }
  },

  loadReport: async (id: string) => {
    set({ loading: true });
    try {
      const report = await getExpenseReportById(id);
      set({ currentReport: report || null, loading: false });
      return report;
    } catch (error) {
      console.error('Failed to load report:', error);
      set({ loading: false });
      return null;
    }
  },

  setFilters: (filters: Partial<ExpenseFilters>) => {
    set((state) => ({
      filters: { ...state.filters, ...filters },
      pagination: { ...state.pagination, current: 1 },
    }));
  },

  setPagination: (pagination: Partial<{ current: number; pageSize: number }>) => {
    set((state) => ({
      pagination: { ...state.pagination, ...pagination },
    }));
  },

  clearCurrentReport: () => {
    set({ currentReport: null });
  },

  createReport: async (report, items) => {
    try {
      const reportNo = get().generateNewReportNo();
      const reportData = { ...report, reportNo } as Omit<ExpenseReport, 'id' | 'createdAt' | 'updatedAt'>;
      const newReport = await createExpenseReport(reportData, items);
      return newReport;
    } catch (error) {
      console.error('Failed to create report:', error);
      return null;
    }
  },

  updateReport: async (id, updates, items) => {
    try {
      await updateExpenseReport(id, updates, items);
      return true;
    } catch (error) {
      console.error('Failed to update report:', error);
      return false;
    }
  },

  deleteReport: async (id) => {
    try {
      await deleteExpenseReport(id);
      set((state) => ({
        reports: state.reports.filter((r) => r.id !== id),
      }));
      return true;
    } catch (error) {
      console.error('Failed to delete report:', error);
      return false;
    }
  },

  submitReport: async (id) => {
    try {
      await submitExpenseReport(id);
      return true;
    } catch (error) {
      console.error('Failed to submit report:', error);
      return false;
    }
  },

  approveReport: async (reportId, approverId, opinion) => {
    try {
      await approveReport(reportId, approverId, opinion);
      return true;
    } catch (error) {
      console.error('Failed to approve report:', error);
      return false;
    }
  },

  rejectReport: async (reportId, approverId, opinion) => {
    try {
      await rejectReport(reportId, approverId, opinion);
      return true;
    } catch (error) {
      console.error('Failed to reject report:', error);
      return false;
    }
  },

  confirmPayment: async (reportId, paymentMethod, transactionNo) => {
    try {
      await confirmPayment(reportId, paymentMethod, transactionNo);
      return true;
    } catch (error) {
      console.error('Failed to confirm payment:', error);
      return false;
    }
  },

  transferApproval: async (reportId, approverId, targetUserId, opinion) => {
    try {
      await transferApproval(reportId, approverId, targetUserId, opinion);
      return true;
    } catch (error) {
      console.error('Failed to transfer approval:', error);
      return false;
    }
  },

  generateNewReportNo: () => {
    return generateReportNo();
  },
}));

export default useExpenseStore;
