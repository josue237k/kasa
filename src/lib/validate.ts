import type {
  Budget,
  Category,
  DebtRecord,
  Frequency,
  Lang,
  Ledger,
  RecurringBill,
  SavingsGoal,
  Transaction,
  TxType,
  Wallet,
  WalletType
} from './types';

export const MAX_AMOUNT = 10_000_000_000;
export const MAX_FEE = 100_000_000;
export const MAX_OPENING_BAL = 100_000_000_000;
export const MAX_RECEIPT_BYTES = 2 * 1024 * 1024;

const WALLET_TYPES = new Set<WalletType>(['cash', 'bank', 'momo', 'om', 'savings', 'card', 'other']);
const TX_TYPES = new Set<TxType>(['expense', 'income', 'transfer', 'debt_out', 'debt_in', 'goal_contrib']);
const FREQUENCIES = new Set<Frequency>(['weekly', 'monthly', 'quarterly', 'yearly']);
const ALLOWED_ICON_KEYS = new Set([
  'cart', 'car', 'home', 'wifi', 'utensils', 'health', 'bag', 'users',
  'film', 'fees', 'briefcase', 'laptop', 'gift', 'plus', 'shield', 'plane',
  'target', 'tag', 'piggy', 'book', 'phone', 'bolt', 'droplet', 'music'
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const LOCAL_RECEIPT_RE = /^\/api\/receipts\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/;
const HTTPS_URL_RE = /^https:\/\/[^\s/?#]+([^\s]*)?$/i;

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidEmail(email: string): boolean {
  return email.length >= 3 && email.length <= 254 && EMAIL_RE.test(email);
}

export function isValidPassword(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.length >= 8 && raw.length <= 128;
}

export function isValidDisplayName(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return trimmed.length >= 1 && trimmed.length <= 80;
}

export function isValidDateISO(val: unknown): val is string {
  return typeof val === 'string' && DATE_RE.test(val);
}

export function isValidMonthKey(val: unknown): val is string {
  return typeof val === 'string' && MONTH_RE.test(val);
}

export function safeReceiptUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  if (LOCAL_RECEIPT_RE.test(trimmed)) return trimmed;
  if (HTTPS_URL_RE.test(trimmed)) return trimmed;
  return '';
}

export function isSafeReceiptFilename(name: string): boolean {
  return /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/.test(name);
}

function str(val: unknown, max: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, max);
}

function idStr(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const t = val.trim();
  if (t.length < 1 || t.length > 80) return null;
  return t;
}

function optId(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  return idStr(val);
}

function intInRange(val: unknown, min: number, max: number, fallback: number): number | null {
  if (val === undefined || val === null) return fallback;
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function epochMs(val: unknown): number {
  const n = Number(val);
  if (Number.isFinite(n) && n >= 0 && n <= 9_999_999_999_999) return Math.round(n);
  return Date.now();
}

function safeColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && COLOR_RE.test(val) ? val : fallback;
}

function safeIcon(val: unknown, fallback: string): string {
  return typeof val === 'string' && ALLOWED_ICON_KEYS.has(val) ? val : fallback;
}

function safeLang(val: unknown): Lang {
  return val === 'en' ? 'en' : 'fr';
}

export function sanitizeLedger(raw: unknown): { ok: true; ledger: Ledger } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'INVALID_LEDGER' };
  }
  const obj = raw as Record<string, unknown>;
  const settingsRaw = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Record<string, unknown>;

  const overallBudget = intInRange(settingsRaw.overallMonthlyBudget, 0, MAX_AMOUNT, 0);
  if (overallBudget === null) return { ok: false, error: 'INVALID_BUDGET' };

  const walletsRaw = Array.isArray(obj.wallets) ? obj.wallets : [];
  if (walletsRaw.length > 100) return { ok: false, error: 'TOO_MANY_WALLETS' };
  const wallets: Wallet[] = [];
  for (const item of walletsRaw) {
    if (!item || typeof item !== 'object') continue;
    const w = item as Record<string, unknown>;
    const id = idStr(w.id);
    const name = str(w.name, 60);
    const type = typeof w.type === 'string' && WALLET_TYPES.has(w.type as WalletType) ? (w.type as WalletType) : 'other';
    const openingBalance = intInRange(w.openingBalance, -MAX_OPENING_BAL, MAX_OPENING_BAL, 0);
    if (!id || !name || openingBalance === null) return { ok: false, error: 'INVALID_WALLET' };
    wallets.push({
      id,
      name,
      type,
      openingBalance,
      color: safeColor(w.color, '#1A4D8F'),
      accountHint: str(w.accountHint, 40),
      archived: Boolean(w.archived),
      createdAt: epochMs(w.createdAt),
      updatedAt: epochMs(w.updatedAt)
    });
  }

  const catsRaw = Array.isArray(obj.categories) ? obj.categories : [];
  if (catsRaw.length > 200) return { ok: false, error: 'TOO_MANY_CATEGORIES' };
  const categories: Category[] = [];
  for (const item of catsRaw) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const id = idStr(c.id);
    const nameFr = str(c.nameFr, 50) || str(c.nameEn, 50);
    const nameEn = str(c.nameEn, 50) || nameFr;
    const type = c.type === 'income' ? 'income' : 'expense';
    if (!id || !nameFr) return { ok: false, error: 'INVALID_CATEGORY' };
    categories.push({
      id,
      nameFr,
      nameEn,
      type,
      icon: safeIcon(c.icon, 'tag'),
      color: safeColor(c.color, '#4B5563'),
      isDefault: Boolean(c.isDefault),
      updatedAt: epochMs(c.updatedAt)
    });
  }

  const txRaw = Array.isArray(obj.transactions) ? obj.transactions : [];
  if (txRaw.length > 10_000) return { ok: false, error: 'TOO_MANY_TRANSACTIONS' };
  const transactions: Transaction[] = [];
  for (const item of txRaw) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Record<string, unknown>;
    const id = idStr(t.id);
    const type = typeof t.type === 'string' && TX_TYPES.has(t.type as TxType) ? (t.type as TxType) : null;
    const amount = intInRange(t.amount, 1, MAX_AMOUNT, 0);
    const fee = intInRange(t.fee, 0, MAX_FEE, 0);
    const walletId = idStr(t.walletId);
    const title = str(t.title, 120);
    if (!id || !type || amount === null || amount <= 0 || fee === null || !walletId || !title || !isValidDateISO(t.date)) {
      return { ok: false, error: 'INVALID_TRANSACTION' };
    }
    const receiptClean = safeReceiptUrl(t.receiptUrl);
    transactions.push({
      id,
      type,
      amount,
      fee,
      walletId,
      toWalletId: optId(t.toWalletId),
      categoryId: optId(t.categoryId),
      title,
      date: t.date,
      notes: str(t.notes, 1000),
      receiptUrl: receiptClean || null,
      receiptName: receiptClean ? (str(t.receiptName, 120) || null) : null,
      recurringId: optId(t.recurringId),
      debtId: optId(t.debtId),
      goalId: optId(t.goalId),
      isInitialDebt: Boolean(t.isInitialDebt),
      createdAt: epochMs(t.createdAt),
      updatedAt: epochMs(t.updatedAt)
    });
  }

  const budgetsRaw = Array.isArray(obj.budgets) ? obj.budgets : [];
  if (budgetsRaw.length > 1000) return { ok: false, error: 'TOO_MANY_BUDGETS' };
  const budgets: Budget[] = [];
  for (const item of budgetsRaw) {
    if (!item || typeof item !== 'object') continue;
    const b = item as Record<string, unknown>;
    const id = idStr(b.id);
    const categoryId = idStr(b.categoryId);
    const limit = intInRange(b.limit, 0, MAX_AMOUNT, 0);
    if (!id || !categoryId || !isValidMonthKey(b.month) || limit === null) {
      return { ok: false, error: 'INVALID_BUDGET' };
    }
    budgets.push({ id, month: b.month, categoryId, limit, updatedAt: epochMs(b.updatedAt) });
  }

  const recRaw = Array.isArray(obj.recurring) ? obj.recurring : [];
  if (recRaw.length > 500) return { ok: false, error: 'TOO_MANY_RECURRING' };
  const recurring: RecurringBill[] = [];
  for (const item of recRaw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const id = idStr(r.id);
    const title = str(r.title, 100);
    const amount = intInRange(r.amount, 1, MAX_AMOUNT, 0);
    const estimatedFee = intInRange(r.estimatedFee, 0, MAX_FEE, 0);
    const walletId = idStr(r.walletId);
    const categoryId = idStr(r.categoryId);
    const frequency = typeof r.frequency === 'string' && FREQUENCIES.has(r.frequency as Frequency) ? (r.frequency as Frequency) : null;
    if (!id || !title || amount === null || amount <= 0 || estimatedFee === null || !walletId || !categoryId || !frequency || !isValidDateISO(r.nextDueDate)) {
      return { ok: false, error: 'INVALID_RECURRING' };
    }
    const lastPaidDate = r.lastPaidDate && isValidDateISO(r.lastPaidDate) ? r.lastPaidDate : null;
    recurring.push({
      id,
      title,
      amount,
      estimatedFee,
      walletId,
      categoryId,
      frequency,
      nextDueDate: r.nextDueDate,
      lastPaidDate,
      active: Boolean(r.active),
      notes: str(r.notes, 500),
      updatedAt: epochMs(r.updatedAt)
    });
  }

  const goalsRaw = Array.isArray(obj.goals) ? obj.goals : [];
  if (goalsRaw.length > 200) return { ok: false, error: 'TOO_MANY_GOALS' };
  const goals: SavingsGoal[] = [];
  for (const item of goalsRaw) {
    if (!item || typeof item !== 'object') continue;
    const g = item as Record<string, unknown>;
    const id = idStr(g.id);
    const name = str(g.name, 80);
    const targetAmount = intInRange(g.targetAmount, 1, MAX_AMOUNT, 0);
    const savedAmount = intInRange(g.savedAmount, 0, MAX_AMOUNT, 0);
    if (!id || !name || targetAmount === null || targetAmount <= 0 || savedAmount === null) {
      return { ok: false, error: 'INVALID_GOAL' };
    }
    const targetDate = typeof g.targetDate === 'string' && isValidDateISO(g.targetDate) ? g.targetDate : '';
    goals.push({
      id,
      name,
      targetAmount,
      savedAmount,
      targetDate,
      walletId: optId(g.walletId),
      color: safeColor(g.color, '#1A4D8F'),
      icon: safeIcon(g.icon, 'target'),
      notes: str(g.notes, 500),
      updatedAt: epochMs(g.updatedAt)
    });
  }

  const debtsRaw = Array.isArray(obj.debts) ? obj.debts : [];
  if (debtsRaw.length > 500) return { ok: false, error: 'TOO_MANY_DEBTS' };
  const debts: DebtRecord[] = [];
  for (const item of debtsRaw) {
    if (!item || typeof item !== 'object') continue;
    const d = item as Record<string, unknown>;
    const id = idStr(d.id);
    const kind = d.kind === 'borrowed' ? 'borrowed' : d.kind === 'lent' ? 'lent' : null;
    const person = str(d.person, 80);
    const amount = intInRange(d.amount, 1, MAX_AMOUNT, 0);
    const paidAmount = intInRange(d.paidAmount, 0, MAX_AMOUNT, 0);
    const walletId = idStr(d.walletId);
    if (!id || !kind || !person || amount === null || amount <= 0 || paidAmount === null || !walletId || !isValidDateISO(d.date)) {
      return { ok: false, error: 'INVALID_DEBT' };
    }
    const dueDate = typeof d.dueDate === 'string' && isValidDateISO(d.dueDate) ? d.dueDate : '';
    debts.push({
      id,
      kind,
      person,
      contact: str(d.contact, 60),
      amount,
      paidAmount,
      walletId,
      date: d.date,
      dueDate,
      notes: str(d.notes, 500),
      status: d.status === 'settled' ? 'settled' : 'active',
      initialLogged: Boolean(d.initialLogged),
      updatedAt: epochMs(d.updatedAt)
    });
  }

  return {
    ok: true,
    ledger: {
      version: 1,
      settings: {
        currency: 'XAF',
        lang: safeLang(settingsRaw.lang),
        overallMonthlyBudget: overallBudget,
        includeFeesInExpenses: settingsRaw.includeFeesInExpenses !== false
      },
      wallets,
      categories,
      transactions,
      budgets,
      recurring,
      goals,
      debts,
      updatedAt: Date.now()
    }
  };
}
