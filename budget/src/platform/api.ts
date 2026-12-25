import { IPC } from '../../shared/ipc';
import { call } from './bridge';

/**
 * Everything the screens can ask for, as `window.api`. Same shape as before the
 * move into DayBook, so no screen had to change; each call now goes over the
 * bridge to core/apiMap.ts, which runs on the app side.
 */
export function createApi() {
  return {
    settings: {
      get: () => call(IPC.GET_SETTINGS),
      update: (patch: unknown) => call(IPC.UPDATE_SETTINGS, patch),
    },
    categories: {
      list: () => call(IPC.LIST_CATEGORIES),
      create: (input: unknown) => call(IPC.CREATE_CATEGORY, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_CATEGORY, id, input),
      remove: (id: number) => call(IPC.DELETE_CATEGORY, id),
    },
    bills: {
      list: () => call(IPC.LIST_BILLS),
      create: (input: unknown) => call(IPC.CREATE_BILL, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_BILL, id, input),
      remove: (id: number) => call(IPC.DELETE_BILL, id),
      upcoming: (from: string, to: string) => call(IPC.UPCOMING_BILLS, from, to),
      toPay: (windowEnd: string) => call(IPC.BILLS_TO_PAY, windowEnd),
      statuses: () => call(IPC.BILL_STATUSES),
    },
    goals: {
      list: () => call(IPC.LIST_GOALS),
      listArchived: () => call(IPC.LIST_ARCHIVED_GOALS),
      create: (input: unknown) => call(IPC.CREATE_GOAL, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_GOAL, id, input),
      remove: (id: number) => call(IPC.DELETE_GOAL, id),
      restore: (id: number) => call(IPC.RESTORE_GOAL, id),
      purge: (id: number) => call(IPC.HARD_DELETE_GOAL, id),
    },
    paychecks: {
      list: () => call(IPC.LIST_PAYCHECKS),
      get: (id: number) => call(IPC.GET_PAYCHECK, id),
      create: (input: unknown) => call(IPC.CREATE_PAYCHECK, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_PAYCHECK, id, input),
      remove: (id: number) => call(IPC.DELETE_PAYCHECK, id),
    },
    debts: {
      list: () => call(IPC.LIST_DEBTS),
      create: (input: unknown) => call(IPC.CREATE_DEBT, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_DEBT, id, input),
      remove: (id: number) => call(IPC.DELETE_DEBT, id),
      markPaidOff: (id: number) => call(IPC.MARK_DEBT_PAID_OFF, id),
      listPaidOff: () => call(IPC.LIST_PAID_OFF_DEBTS),
      restore: (id: number) => call(IPC.RESTORE_DEBT, id),
    },
    expenseCategories: {
      list: () => call(IPC.LIST_EXPENSE_CATEGORIES),
      create: (input: unknown) => call(IPC.CREATE_EXPENSE_CATEGORY, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_EXPENSE_CATEGORY, id, input),
      remove: (id: number) => call(IPC.DELETE_EXPENSE_CATEGORY, id),
    },
    expenses: {
      list: () => call(IPC.LIST_EXPENSES),
      create: (input: unknown) => call(IPC.CREATE_EXPENSE, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_EXPENSE, id, input),
      remove: (id: number) => call(IPC.DELETE_EXPENSE, id),
    },
    recurringExpenses: {
      list: (includeArchived?: boolean) => call(IPC.LIST_RECURRING, includeArchived),
      create: (input: unknown) => call(IPC.CREATE_RECURRING, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_RECURRING, id, input),
      remove: (id: number) => call(IPC.DELETE_RECURRING, id),
      importBills: () => call(IPC.IMPORT_BILLS_RECURRING),
    },
    registered: {
      list: () => call(IPC.LIST_REGISTERED),
      create: (input: unknown) => call(IPC.CREATE_REGISTERED, input),
      update: (id: number, input: unknown) => call(IPC.UPDATE_REGISTERED, id, input),
      remove: (id: number) => call(IPC.DELETE_REGISTERED, id),
      addContribution: (input: unknown) => call(IPC.ADD_REGISTERED_CONTRIBUTION, input),
      removeContribution: (id: number) => call(IPC.DELETE_REGISTERED_CONTRIBUTION, id),
      startYear: (id: number, input: unknown) => call(IPC.REGISTERED_START_YEAR, id, input),
      snoozeNewYear: (id: number) => call(IPC.REGISTERED_SNOOZE_NEW_YEAR, id),
      ackSummary: (id: number) => call(IPC.REGISTERED_ACK_SUMMARY, id),
    },
    budgets: {
      list: () => call(IPC.LIST_BUDGETS),
      set: (categoryId: number, monthlyLimit: number) =>
        call(IPC.SET_BUDGET, categoryId, monthlyLimit),
    },
    budget: {
      month: (month?: string) => call(IPC.BUDGET_MONTH, month),
      setLine: (month: string, kind: string, refId: number, amount: number) =>
        call(IPC.BUDGET_SET_LINE, month, kind, refId, amount),
      removeLine: (month: string, kind: string, refId: number) =>
        call(IPC.BUDGET_REMOVE_LINE, month, kind, refId),
      savePlan: (month: string, lines: unknown, confirm: boolean) =>
        call(IPC.BUDGET_SAVE_PLAN, month, lines, confirm),
      confirm: (month: string) => call(IPC.BUDGET_CONFIRM, month),
      leftover: () => call(IPC.BUDGET_LEFTOVER),
      settleLeftover: (month: string, goalId: number | null, amount: number) =>
        call(IPC.BUDGET_SETTLE_LEFTOVER, month, goalId, amount),
      leftoverYear: (year?: number) => call(IPC.BUDGET_LEFTOVER_YEAR, year),
    },
    paydays: {
      confirm: (payday: string, amount: number) => call(IPC.PAYDAY_CONFIRM, payday, amount),
      snooze: (payday: string) => call(IPC.PAYDAY_SNOOZE, payday),
      missed: () => call(IPC.PAYDAY_MISSED),
    },
    funds: {
      addTransaction: (input: unknown) => call(IPC.FUND_ADD_TX, input),
      removeTransaction: (id: number) => call(IPC.FUND_DELETE_TX, id),
      activity: (goalId: number) => call(IPC.FUND_ACTIVITY, goalId),
    },
    dashboard: { get: () => call(IPC.DASHBOARD) },
    reports: {
      categories: (from: string, to: string) => call(IPC.REPORT_CATEGORIES, from, to),
      monthly: (months: number) => call(IPC.REPORT_MONTHLY, months),
      expenses: (from: string, to: string) => call(IPC.REPORT_EXPENSES, from, to),
      weekly: (weekStart?: string) => call(IPC.REPORT_WEEKLY, weekStart),
    },
    calendar: {
      events: (from: string, to: string) => call(IPC.CALENDAR_EVENTS, from, to),
    },
    db: {
      backup: () => call<{ ok: boolean; path?: string }>(IPC.DB_BACKUP),
      restore: () => call<{ ok: boolean }>(IPC.DB_RESTORE),
    },
    files: {
      exportCsv: (defaultName: string, content: string) =>
        call<{ ok: boolean; path?: string }>(IPC.EXPORT_CSV, defaultName, content),
      exportText: (defaultName: string, content: string) =>
        call<{ ok: boolean; path?: string }>(IPC.EXPORT_TEXT, defaultName, content),
    },
  };
}
