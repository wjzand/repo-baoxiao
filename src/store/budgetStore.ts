import { create } from 'zustand';
import type { Budget, BudgetWithDepartment, BudgetAdjustment } from '../types';
import { getBudgets, updateBudget } from '../db/operations';

interface BudgetState {
  budgets: BudgetWithDepartment[];
  currentBudget: Budget | null;
  adjustments: BudgetAdjustment[];
  loading: boolean;
  selectedYear: number;

  loadBudgets: (year?: number) => Promise<void>;
  setSelectedYear: (year: number) => void;
  updateBudget: (id: string, updates: Partial<Budget>) => Promise<boolean>;
}

export const useBudgetStore = create<BudgetState>((set, get) => ({
  budgets: [],
  currentBudget: null,
  adjustments: [],
  loading: false,
  selectedYear: new Date().getFullYear(),

  loadBudgets: async (year?: number) => {
    set({ loading: true });
    try {
      const targetYear = year || get().selectedYear;
      const budgets = await getBudgets(targetYear);
      set({ budgets, selectedYear: targetYear, loading: false });
    } catch (error) {
      console.error('Failed to load budgets:', error);
      set({ loading: false });
    }
  },

  setSelectedYear: (year: number) => {
    set({ selectedYear: year });
  },

  updateBudget: async (id, updates) => {
    try {
      await updateBudget(id, updates);
      set((state) => ({
        budgets: state.budgets.map((b) =>
          b.id === id ? { ...b, ...updates } : b
        ),
      }));
      return true;
    } catch (error) {
      console.error('Failed to update budget:', error);
      return false;
    }
  },
}));

export default useBudgetStore;
