import { create } from 'zustand';
import type { ExpenseReportWithDetails } from '../types';
import { getPendingApprovals, getExpenseReports } from '../db/operations';

interface ApprovalState {
  pendingApprovals: ExpenseReportWithDetails[];
  approvedHistory: ExpenseReportWithDetails[];
  currentApproval: ExpenseReportWithDetails | null;
  loading: boolean;
  activeTab: 'pending' | 'approved';

  loadPendingApprovals: (userId: string, userRole: string, departmentId?: string) => Promise<void>;
  loadApprovedHistory: (userId: string) => Promise<void>;
  setActiveTab: (tab: 'pending' | 'approved') => void;
  setCurrentApproval: (approval: ExpenseReportWithDetails | null) => void;
}

export const useApprovalStore = create<ApprovalState>((set) => ({
  pendingApprovals: [],
  approvedHistory: [],
  currentApproval: null,
  loading: false,
  activeTab: 'pending',

  loadPendingApprovals: async (userId: string, userRole: string, departmentId?: string) => {
    set({ loading: true });
    try {
      const approvals = await getPendingApprovals(userId, userRole, departmentId);
      set({ pendingApprovals: approvals, loading: false });
    } catch (error) {
      console.error('Failed to load pending approvals:', error);
      set({ loading: false });
    }
  },

  loadApprovedHistory: async (userId: string) => {
    set({ loading: true });
    try {
      const reports = await getExpenseReports();
      const filtered = reports.filter(r => 
        r.approvals?.some(a => a.approverId === userId && a.result !== 'transferred')
      );
      set({ approvedHistory: filtered, loading: false });
    } catch (error) {
      console.error('Failed to load approved history:', error);
      set({ loading: false });
    }
  },

  setActiveTab: (tab) => {
    set({ activeTab: tab });
  },

  setCurrentApproval: (approval) => {
    set({ currentApproval: approval });
  },
}));

export default useApprovalStore;
