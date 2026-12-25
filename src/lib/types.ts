export type Lang = 'fr' | 'en';
export type ThemePref = 'system' | 'light' | 'dark';

export type WalletType = 'cash' | 'bank' | 'momo' | 'om' | 'savings' | 'card' | 'other';
export type CategoryType = 'expense' | 'income';
export type TxType = 'expense' | 'income' | 'transfer' | 'debt_out' | 'debt_in' | 'goal_contrib';
export type Frequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type DebtKind = 'lent' | 'borrowed';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: number;
  updatedAt: number;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: number;
}

export interface SessionPayload {
  uid: string;
  email: string;
  name: string;
  exp: number;
}

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  openingBalance: number;
  color: string;
  accountHint: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Category {
  id: string;
  nameFr: string;
  nameEn: string;
  type: CategoryType;
  icon: string;
  color: string;
  isDefault?: boolean;
  updatedAt: number;
}

export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  fee: number;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  title: string;
  date: string;
  notes: string;
  receiptUrl: string | null;
  receiptName: string | null;
  recurringId: string | null;
  debtId: string | null;
  goalId: string | null;
  isInitialDebt: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Budget {
  id: string;
  month: string;
  categoryId: string;
  limit: number;
  updatedAt: number;
}

export interface RecurringBill {
  id: string;
  title: string;
  amount: number;
  estimatedFee: number;
  walletId: string;
  categoryId: string;
  frequency: Frequency;
  nextDueDate: string;
  lastPaidDate: string | null;
  active: boolean;
  notes: string;
  updatedAt: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string;
  walletId: string | null;
  color: string;
  icon: string;
  notes: string;
  updatedAt: number;
}

export interface DebtRecord {
  id: string;
  kind: DebtKind;
  person: string;
  contact: string;
  amount: number;
  paidAmount: number;
  walletId: string;
  date: string;
  dueDate: string;
  notes: string;
  status: 'active' | 'settled';
  initialLogged: boolean;
  updatedAt: number;
}

export interface LedgerSettings {
  currency: 'XAF';
  lang: Lang;
  overallMonthlyBudget: number;
  includeFeesInExpenses: boolean;
}

export interface Ledger {
  version: 1;
  settings: LedgerSettings;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringBill[];
  goals: SavingsGoal[];
  debts: DebtRecord[];
  updatedAt: number;
}

export interface DebtStats {
  repayments: Transaction[];
  paid: number;
  remaining: number;
  pct: number;
  settled: boolean;
  overdue: boolean;
}

export interface MonthMetrics {
  txs: Transaction[];
  income: number;
  rawExpense: number;
  totalFees: number;
  expenses: number;
  net: number;
  savingsRate: number;
  byCat: Record<string, number>;
  byWallet: Record<string, { in: number; out: number; fees: number }>;
}
