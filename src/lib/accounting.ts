import type {
  Category,
  DebtRecord,
  DebtStats,
  Frequency,
  Ledger,
  MonthMetrics,
  Transaction,
  Wallet
} from './types';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function toMonthKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toISODate(new Date(y, m - 1, d + days));
}

export function shiftMonth(mk: string, delta: number): string {
  const [y, m] = mk.split('-').map(Number);
  return toMonthKey(new Date(y, m - 1 + delta, 1));
}

export function diffDays(fromISO: string, toISO: string): number {
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86_400_000);
}

export function advanceDueDate(iso: string, freq: Frequency): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (freq === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (freq === 'monthly') dt.setMonth(dt.getMonth() + 1);
  else if (freq === 'quarterly') dt.setMonth(dt.getMonth() + 3);
  else if (freq === 'yearly') dt.setFullYear(dt.getFullYear() + 1);
  return toISODate(dt);
}

export function formatXAF(amount: number, showSign = false): string {
  const n = Math.round(Number(amount) || 0);
  const abs = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (n < 0) return `-${abs} FCFA`;
  if (showSign && n > 0) return `+${abs} FCFA`;
  return `${abs} FCFA`;
}

export function formatCompact(amount: number): string {
  const n = Math.round(Number(amount) || 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const v = abs / 1_000_000;
    return `${sign}${v.toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
  return `${sign}${abs}`;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function walletBalance(ledger: Ledger, walletId: string): number {
  const wallet = ledger.wallets.find((w) => w.id === walletId);
  if (!wallet) return 0;
  let bal = Number(wallet.openingBalance) || 0;
  for (const tx of ledger.transactions) {
    const amt = Number(tx.amount) || 0;
    const fee = Number(tx.fee) || 0;
    if (tx.type === 'income' && tx.walletId === walletId) bal += amt;
    else if (tx.type === 'expense' && tx.walletId === walletId) bal -= amt + fee;
    else if (tx.type === 'transfer') {
      if (tx.walletId === walletId) bal -= amt + fee;
      if (tx.toWalletId === walletId) bal += amt;
    } else if (tx.type === 'debt_out' && tx.walletId === walletId) bal -= amt + fee;
    else if (tx.type === 'debt_in' && tx.walletId === walletId) bal += amt;
    else if (tx.type === 'goal_contrib') {
      if (tx.toWalletId && tx.toWalletId !== tx.walletId) {
        if (tx.walletId === walletId) bal -= amt + fee;
        if (tx.toWalletId === walletId) bal += amt;
      } else if (tx.walletId === walletId && fee > 0) {
        bal -= fee;
      }
    }
  }
  return bal;
}

export function totalNetBalance(ledger: Ledger): number {
  return ledger.wallets
    .filter((w) => !w.archived)
    .reduce((sum, w) => sum + walletBalance(ledger, w.id), 0);
}

export function txInMonth(ledger: Ledger, mk: string): Transaction[] {
  return ledger.transactions.filter((tx) => tx.date && tx.date.slice(0, 7) === mk);
}

export function monthMetrics(ledger: Ledger, mk: string): MonthMetrics {
  const txs = txInMonth(ledger, mk);
  const inclFees = ledger.settings.includeFeesInExpenses;
  let income = 0;
  let rawExpense = 0;
  let totalFees = 0;
  const byCat: Record<string, number> = {};
  const byWallet: Record<string, { in: number; out: number; fees: number }> = {};

  for (const w of ledger.wallets) {
    byWallet[w.id] = { in: 0, out: 0, fees: 0 };
  }

  for (const tx of txs) {
    const amt = Number(tx.amount) || 0;
    const fee = Number(tx.fee) || 0;
    totalFees += fee;
    if (byWallet[tx.walletId]) byWallet[tx.walletId].fees += fee;

    if (tx.type === 'income') {
      income += amt;
      if (byWallet[tx.walletId]) byWallet[tx.walletId].in += amt;
    } else if (tx.type === 'expense') {
      rawExpense += amt;
      const key = tx.categoryId || 'uncat';
      byCat[key] = (byCat[key] || 0) + amt;
      if (byWallet[tx.walletId]) byWallet[tx.walletId].out += amt;
    } else if (tx.type === 'transfer') {
      if (byWallet[tx.walletId]) byWallet[tx.walletId].out += amt;
      if (tx.toWalletId && byWallet[tx.toWalletId]) byWallet[tx.toWalletId].in += amt;
    } else if (tx.type === 'debt_out') {
      if (byWallet[tx.walletId]) byWallet[tx.walletId].out += amt;
    } else if (tx.type === 'debt_in') {
      if (byWallet[tx.walletId]) byWallet[tx.walletId].in += amt;
    }
  }

  const expenses = rawExpense + (inclFees ? totalFees : 0);
  const net = income - expenses;
  const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
  return { txs, income, rawExpense, totalFees, expenses, net, savingsRate, byCat, byWallet };
}

export function categorySpentInMonth(ledger: Ledger, categoryId: string, mk: string): number {
  return txInMonth(ledger, mk)
    .filter((tx) => tx.type === 'expense' && tx.categoryId === categoryId)
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
}

export function debtStats(ledger: Ledger, debt: DebtRecord, today = todayISO()): DebtStats {
  const repayType = debt.kind === 'lent' ? 'debt_in' : 'debt_out';
  const repayments = ledger.transactions
    .filter((tx) => tx.debtId === debt.id && !tx.isInitialDebt && tx.type === repayType)
    .sort((a, b) => b.date.localeCompare(a.date));
  const paid = repayments.length > 0 || debt.initialLogged
    ? repayments.reduce((sum, r) => sum + (Number(r.amount) || 0), 0)
    : (Number(debt.paidAmount) || 0);
  const remaining = Math.max(0, (Number(debt.amount) || 0) - paid);
  const pct = debt.amount > 0 ? Math.min(100, Math.round((paid / debt.amount) * 100)) : 0;
  const overdue = remaining > 0 && Boolean(debt.dueDate) && debt.dueDate < today;
  return { repayments, paid, remaining, pct, settled: remaining <= 0, overdue };
}

export function csvCell(val: unknown): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildCsv(rows: Transaction[], categories: Category[], wallets: Wallet[], lang: 'fr' | 'en'): string {
  const catMap = new Map(categories.map((c) => [c.id, lang === 'fr' ? c.nameFr : c.nameEn]));
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
  const header = ['Date', 'Type', 'Title', 'Category', 'Account', 'Destination', 'Amount (XAF)', 'Fee (XAF)', 'Receipt', 'Notes'];
  const lines = [header.map(csvCell).join(',')];
  for (const tx of rows) {
    lines.push([
      csvCell(tx.date),
      csvCell(tx.type),
      csvCell(tx.title),
      csvCell(tx.categoryId ? catMap.get(tx.categoryId) || '' : ''),
      csvCell(walletMap.get(tx.walletId) || ''),
      csvCell(tx.toWalletId ? walletMap.get(tx.toWalletId) || '' : ''),
      Number(tx.amount) || 0,
      Number(tx.fee) || 0,
      tx.receiptUrl ? 'Yes' : 'No',
      csvCell(tx.notes || '')
    ].join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}

export function parseContactLink(raw: string): { href: string; type: 'mailto' | 'tel'; label: string } | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { href: `mailto:${trimmed}`, type: 'mailto', label: trimmed };
  }
  const digits = trimmed.replace(/[^\d+]/g, '');
  if (/^\+?\d{7,15}$/.test(digits) && /^[\d+\s().-]+$/.test(trimmed)) {
    return { href: `tel:${digits}`, type: 'tel', label: trimmed };
  }
  return null;
}

export function catDisplayName(cat: Category | undefined, lang: 'fr' | 'en'): string {
  if (!cat) return '';
  return lang === 'fr' ? cat.nameFr || cat.nameEn : cat.nameEn || cat.nameFr;
}
