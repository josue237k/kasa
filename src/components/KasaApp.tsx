'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  addDaysISO,
  advanceDueDate,
  buildCsv,
  catDisplayName,
  categorySpentInMonth,
  debtStats,
  diffDays,
  formatXAF,
  monthMetrics,
  parseContactLink,
  shiftMonth,
  todayISO,
  toMonthKey,
  totalNetBalance,
  uid,
  walletBalance
} from '@/lib/accounting';
import { createEmptyLedger } from '@/lib/defaults';
import { formatDateLabel, getDict, monthLabel } from '@/lib/i18n';
import { CatIcon, KasaMark, UiIcon } from '@/lib/icons';
import type {
  Budget,
  Category,
  DebtRecord,
  Lang,
  Ledger,
  PublicUser,
  RecurringBill,
  SavingsGoal,
  ThemePref,
  Transaction,
  TxType,
  Wallet
} from '@/lib/types';
import { CategoryDonutChart, SixMonthBarChart } from './Charts';
import {
  BudgetDialog,
  CategoriesDialog,
  ConfirmDialog,
  ContributeDialog,
  DebtDialog,
  GoalDialog,
  PayRecurringDialog,
  ReceiptLightboxDialog,
  RecurringDialog,
  RepayDialog,
  StartingBalancesDialog,
  TransactionDialog,
  WalletDialog
} from './Dialogs';
import SettingsView from './SettingsView';

type TabKey = 'home' | 'tx' | 'plan' | 'insights' | 'settings';
type PlanSubTab = 'budgets' | 'bills' | 'goals' | 'debts';
type SyncState = 'idle' | 'saving' | 'saved' | 'error';

interface ToastItem {
  id: number;
  message: string;
  isError?: boolean;
  undo?: () => void;
  retry?: () => void;
}

function downloadFile(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function applyThemePreference(pref: ThemePref) {
  try {
    if (pref === 'system') {
      window.localStorage.removeItem('kasa_color_scheme');
      delete document.documentElement.dataset.theme;
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.setAttribute('content', 'light dark');
    } else {
      window.localStorage.setItem('kasa_color_scheme', pref);
      document.documentElement.dataset.theme = pref;
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.setAttribute('content', pref);
    }
  } catch {
    // Ignore storage issues.
  }
}

export default function KasaApp({
  initialUser,
  initialLedger
}: {
  initialUser: PublicUser;
  initialLedger: Ledger;
}) {
  const [user, setUser] = useState<PublicUser>(initialUser);
  const [ledger, setLedger] = useState<Ledger>(initialLedger);
  const [tab, setTab] = useState<TabKey>('home');
  const [planTab, setPlanTab] = useState<PlanSubTab>('budgets');
  const [month, setMonth] = useState<string>(() => toMonthKey(new Date()));
  const [theme, setTheme] = useState<ThemePref>('system');
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Filters
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | TxType>('all');
  const [filterWallet, setFilterWallet] = useState('all');
  const [filterCat, setFilterCat] = useState('all');
  const [filterScope, setFilterScope] = useState<'month' | 'all'>('month');
  const [filterReceipt, setFilterReceipt] = useState(false);

  // Dialog states
  const [txDialogOpen, setTxDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [startBalOpen, setStartBalOpen] = useState(false);
  const [walletDialogOpen, setWalletDialogOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [budgetDialogState, setBudgetDialogState] = useState<{ open: boolean; mode: 'overall' | 'category'; editing: Budget | null }>({ open: false, mode: 'category', editing: null });
  const [catsOpen, setCatsOpen] = useState(false);
  const [recDialogOpen, setRecDialogOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<RecurringBill | null>(null);
  const [payingRec, setPayingRec] = useState<RecurringBill | null>(null);
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [debtDialogOpen, setDebtDialogOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtRecord | null>(null);
  const [repayDebt, setRepayDebt] = useState<DebtRecord | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string | null; name: string }>({ url: null, name: '' });
  const [confirmState, setConfirmState] = useState<{ title: string; message: string; danger?: boolean; onConfirm: () => void } | null>(null);

  const lang: Lang = ledger.settings.lang === 'en' ? 'en' : 'fr';
  const d = getDict(lang);
  const today = todayISO();
  const yesterday = addDaysISO(today, -1);

  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const toastSeqRef = useRef(0);
  const ledgerRef = useRef<Ledger>(ledger);
  ledgerRef.current = ledger;

  const notify = useCallback((message: string, isError = false, extra?: { undo?: () => void; retry?: () => void }) => {
    const id = ++toastSeqRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, message, isError, ...extra }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, extra?.undo || extra?.retry ? 6500 : 3200);
  }, []);

  const dismissToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('kasa_color_scheme');
      if (saved === 'light' || saved === 'dark') setTheme(saved);
    } catch {
      // Ignore.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    const titles: Record<TabKey, string> = {
      home: d.navHome,
      tx: d.navTx,
      plan: d.navPlan,
      insights: d.navInsights,
      settings: d.navSettings
    };
    document.title = `${titles[tab]} | Kasa`;
  }, [lang, tab, d.navHome, d.navTx, d.navPlan, d.navInsights, d.navSettings]);

  // Keyboard shortcut: N opens new transaction modal.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'n' && e.key !== 'N') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      setEditingTx(null);
      setTxDialogOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const persistLedger = useCallback((next: Ledger) => {
    setSyncState('saving');
    saveChainRef.current = saveChainRef.current.then(async () => {
      try {
        const res = await fetch('/api/ledger', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ledger: next })
        });
        if (res.status === 401) {
          window.location.assign('/');
          return;
        }
        if (!res.ok) {
          throw new Error(`HTTP_${res.status}`);
        }
        setSyncState('saved');
      } catch {
        setSyncState('error');
        notify(d.saveError, true, {
          retry: () => persistLedger(ledgerRef.current)
        });
      }
    });
  }, [d.saveError, notify]);

  const commitLedger = useCallback((updater: (prev: Ledger) => Ledger) => {
    const next = { ...updater(ledgerRef.current), updatedAt: Date.now() };
    ledgerRef.current = next;
    setLedger(next);
    persistLedger(next);
    return next;
  }, [persistLedger]);

  // Derived metrics
  const walletMap = useMemo(() => new Map(ledger.wallets.map((w) => [w.id, w])), [ledger.wallets]);
  const catMap = useMemo(() => new Map(ledger.categories.map((c) => [c.id, c])), [ledger.categories]);
  const activeWallets = useMemo(() => ledger.wallets.filter((w) => !w.archived), [ledger.wallets]);
  const totalBalance = useMemo(() => totalNetBalance(ledger), [ledger]);
  const metrics = useMemo(() => monthMetrics(ledger, month), [ledger, month]);

  const recentTxs = useMemo(() => {
    return [...ledger.transactions]
      .sort((a, b) => (b.date.localeCompare(a.date) || b.createdAt - a.createdAt))
      .slice(0, 5);
  }, [ledger.transactions]);

  const filteredTxs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...ledger.transactions]
      .filter((tx) => {
        if (filterScope === 'month' && tx.date.slice(0, 7) !== month) return false;
        if (filterType !== 'all' && tx.type !== filterType) return false;
        if (filterWallet !== 'all' && tx.walletId !== filterWallet && tx.toWalletId !== filterWallet) return false;
        if (filterCat !== 'all' && tx.categoryId !== filterCat) return false;
        if (filterReceipt && !tx.receiptUrl) return false;
        if (q) {
          const wName = walletMap.get(tx.walletId)?.name || '';
          const toName = tx.toWalletId ? (walletMap.get(tx.toWalletId)?.name || '') : '';
          const cObj = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
          const hay = `${tx.title} ${tx.notes} ${tx.amount} ${wName} ${toName} ${catDisplayName(cObj, lang)}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date.localeCompare(a.date) || b.createdAt - a.createdAt));
  }, [ledger.transactions, filterScope, month, filterType, filterWallet, filterCat, filterReceipt, search, walletMap, catMap, lang]);

  const groupedTxs = useMemo(() => {
    const groups: { date: string; items: Transaction[] }[] = [];
    for (const tx of filteredTxs) {
      const last = groups[groups.length - 1];
      if (last && last.date === tx.date) last.items.push(tx);
      else groups.push({ date: tx.date, items: [tx] });
    }
    return groups;
  }, [filteredTxs]);

  const filteredTotals = useMemo(() => {
    let inflows = 0;
    let outflows = 0;
    let fees = 0;
    for (const tx of filteredTxs) {
      fees += tx.fee;
      if (tx.type === 'income' || tx.type === 'debt_in') inflows += tx.amount;
      else if (tx.type === 'expense' || tx.type === 'debt_out') outflows += tx.amount;
    }
    return { inflows, outflows, fees };
  }, [filteredTxs]);

  const sixMonthData = useMemo(() => {
    const points = [];
    for (let i = -5; i <= 0; i++) {
      const mk = shiftMonth(month, i);
      const m = monthMetrics(ledger, mk);
      points.push({
        key: mk,
        label: d.months[Number(mk.slice(5, 7)) - 1],
        income: m.income,
        expenses: m.expenses
      });
    }
    return points;
  }, [ledger, month, d.months]);

  const donutSlices = useMemo(() => {
    return Object.entries(metrics.byCat)
      .map(([catId, amount]) => {
        const cat = catMap.get(catId);
        return {
          id: catId,
          label: cat ? catDisplayName(cat, lang) : (lang === 'fr' ? 'Autre' : 'Other'),
          amount,
          color: cat?.color || '#6B7280'
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [metrics.byCat, catMap, lang]);

  const monthBudgets = useMemo(() => ledger.budgets.filter((b) => b.month === month), [ledger.budgets, month]);

  const monthlyBillTotal = useMemo(() => {
    return ledger.recurring
      .filter((r) => r.active)
      .reduce((sum, r) => {
        const est = r.amount + r.estimatedFee;
        if (r.frequency === 'weekly') return sum + Math.round(est * 4.33);
        if (r.frequency === 'quarterly') return sum + Math.round(est / 3);
        if (r.frequency === 'yearly') return sum + Math.round(est / 12);
        return sum + est;
      }, 0);
  }, [ledger.recurring]);

  // Handlers
  const handleSaveTx = (tx: Transaction, isEdit: boolean) => {
    const prevSnapshot = ledgerRef.current;
    commitLedger((prev) => {
      const nextTxs = isEdit
        ? prev.transactions.map((item) => (item.id === tx.id ? tx : item))
        : [tx, ...prev.transactions];

      // Adjust linked goal savedAmount if editing a goal contribution amount
      let nextGoals = prev.goals;
      if (isEdit && tx.type === 'goal_contrib' && tx.goalId) {
        const oldTx = prevSnapshot.transactions.find((t) => t.id === tx.id);
        if (oldTx) {
          const delta = tx.amount - oldTx.amount;
          nextGoals = prev.goals.map((g) =>
            g.id === tx.goalId ? { ...g, savedAmount: Math.max(0, g.savedAmount + delta), updatedAt: Date.now() } : g
          );
        }
      }
      return { ...prev, transactions: nextTxs, goals: nextGoals };
    });

    setTxDialogOpen(false);
    setEditingTx(null);

    if (!isEdit && tx.type === 'expense' && tx.categoryId) {
      const txMonth = tx.date.slice(0, 7);
      const bud = ledgerRef.current.budgets.find((b) => b.month === txMonth && b.categoryId === tx.categoryId);
      if (bud && bud.limit > 0) {
        const spent = categorySpentInMonth(ledgerRef.current, tx.categoryId, txMonth);
        const cname = catDisplayName(catMap.get(tx.categoryId), lang);
        if (spent > bud.limit) {
          notify(`${d.budgetWarningOver} ${cname} (${formatXAF(spent)} / ${formatXAF(bud.limit)})`, true);
          return;
        }
        if (spent >= bud.limit * 0.8) {
          notify(`${d.budgetWarningNear} ${cname} (${Math.round((spent / bud.limit) * 100)}%)`);
          return;
        }
      }
    }
    notify(d.saved);
  };

  const handleDeleteTx = (tx: Transaction) => {
    const prevSnapshot = ledgerRef.current;
    commitLedger((prev) => {
      const nextTxs = prev.transactions.filter((item) => item.id !== tx.id);
      let nextGoals = prev.goals;
      if (tx.type === 'goal_contrib' && tx.goalId) {
        nextGoals = prev.goals.map((g) =>
          g.id === tx.goalId ? { ...g, savedAmount: Math.max(0, g.savedAmount - tx.amount), updatedAt: Date.now() } : g
        );
      }
      return { ...prev, transactions: nextTxs, goals: nextGoals };
    });
    setTxDialogOpen(false);
    setEditingTx(null);
    notify(d.opDeleted, false, {
      undo: () => commitLedger(() => prevSnapshot)
    });
  };

  const handleSaveStartingBalances = (updates: Record<string, number>, overallBudget: number) => {
    commitLedger((prev) => ({
      ...prev,
      settings: { ...prev.settings, overallMonthlyBudget: overallBudget },
      wallets: prev.wallets.map((w) =>
        Object.prototype.hasOwnProperty.call(updates, w.id)
          ? { ...w, openingBalance: updates[w.id], updatedAt: Date.now() }
          : w
      )
    }));
    setStartBalOpen(false);
    notify(d.saved);
  };

  const handleSaveWallet = (wallet: Wallet, isEdit: boolean) => {
    commitLedger((prev) => ({
      ...prev,
      wallets: isEdit ? prev.wallets.map((w) => (w.id === wallet.id ? wallet : w)) : [...prev.wallets, wallet]
    }));
    setWalletDialogOpen(false);
    setEditingWallet(null);
    notify(d.saved);
  };

  const handleToggleArchiveWallet = (wallet: Wallet) => {
    commitLedger((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w) => (w.id === wallet.id ? { ...w, archived: !w.archived, updatedAt: Date.now() } : w))
    }));
    notify(d.saved);
  };

  const handleSaveCategory = (cat: Category, isEdit: boolean) => {
    commitLedger((prev) => ({
      ...prev,
      categories: isEdit ? prev.categories.map((c) => (c.id === cat.id ? cat : c)) : [...prev.categories, cat]
    }));
    notify(d.saved);
  };

  const handleDeleteCategory = (id: string) => {
    commitLedger((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
      budgets: prev.budgets.filter((b) => b.categoryId !== id)
    }));
    notify(d.toastDeleted);
  };

  const handleSaveOverallBudget = (limit: number) => {
    commitLedger((prev) => ({ ...prev, settings: { ...prev.settings, overallMonthlyBudget: limit } }));
    setBudgetDialogState({ open: false, mode: 'category', editing: null });
    notify(d.saved);
  };

  const handleSaveCategoryBudget = (b: Budget) => {
    commitLedger((prev) => {
      const exists = prev.budgets.some((x) => x.id === b.id || (x.month === b.month && x.categoryId === b.categoryId));
      return {
        ...prev,
        budgets: exists
          ? prev.budgets.map((x) => (x.id === b.id || (x.month === b.month && x.categoryId === b.categoryId) ? b : x))
          : [...prev.budgets, b]
      };
    });
    setBudgetDialogState({ open: false, mode: 'category', editing: null });
    notify(d.saved);
  };

  const handleDeleteCategoryBudget = (id: string) => {
    commitLedger((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== id) }));
    setBudgetDialogState({ open: false, mode: 'category', editing: null });
    notify(d.toastDeleted);
  };

  const handleCopyPrevMonthBudgets = () => {
    const prevMk = shiftMonth(month, -1);
    const prevBudgets = ledger.budgets.filter((b) => b.month === prevMk);
    const existingCats = new Set(monthBudgets.map((b) => b.categoryId));
    const toAdd = prevBudgets
      .filter((b) => !existingCats.has(b.categoryId))
      .map((b) => ({ ...b, id: uid('bud'), month, updatedAt: Date.now() }));
    if (toAdd.length === 0) {
      notify(d.nothingToCopy);
      return;
    }
    commitLedger((prev) => ({ ...prev, budgets: [...prev.budgets, ...toAdd] }));
    notify(d.copiedBudgets);
  };

  const handleSaveRecurring = (bill: RecurringBill, isEdit: boolean) => {
    commitLedger((prev) => ({
      ...prev,
      recurring: isEdit ? prev.recurring.map((r) => (r.id === bill.id ? bill : r)) : [...prev.recurring, bill]
    }));
    setRecDialogOpen(false);
    setEditingRec(null);
    notify(d.saved);
  };

  const handleConfirmPayRecurring = (bill: RecurringBill, amount: number, fee: number, walletId: string, date: string) => {
    const now = Date.now();
    const tx: Transaction = {
      id: uid('tx'),
      type: 'expense',
      amount,
      fee,
      walletId,
      toWalletId: null,
      categoryId: bill.categoryId,
      title: bill.title,
      date,
      notes: bill.notes || '',
      receiptUrl: null,
      receiptName: null,
      recurringId: bill.id,
      debtId: null,
      goalId: null,
      isInitialDebt: false,
      createdAt: now,
      updatedAt: now
    };
    const nextDue = advanceDueDate(bill.nextDueDate, bill.frequency);
    commitLedger((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
      recurring: prev.recurring.map((r) =>
        r.id === bill.id ? { ...r, nextDueDate: nextDue, lastPaidDate: date, updatedAt: now } : r
      )
    }));
    setPayingRec(null);
    notify(d.toastPaid);
  };

  const handleSaveGoal = (goal: SavingsGoal, isEdit: boolean) => {
    commitLedger((prev) => ({
      ...prev,
      goals: isEdit ? prev.goals.map((g) => (g.id === goal.id ? goal : g)) : [...prev.goals, goal]
    }));
    setGoalDialogOpen(false);
    setEditingGoal(null);
    notify(d.saved);
  };

  const handleContributeGoal = (goal: SavingsGoal, amount: number, fromWalletId: string, toWalletId: string | null, date: string) => {
    const now = Date.now();
    const tx: Transaction = {
      id: uid('tx'),
      type: 'goal_contrib',
      amount,
      fee: 0,
      walletId: fromWalletId,
      toWalletId,
      categoryId: null,
      title: `${d.goalContrib}: ${goal.name}`,
      date,
      notes: '',
      receiptUrl: null,
      receiptName: null,
      recurringId: null,
      debtId: null,
      goalId: goal.id,
      isInitialDebt: false,
      createdAt: now,
      updatedAt: now
    };
    commitLedger((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
      goals: prev.goals.map((g) => (g.id === goal.id ? { ...g, savedAmount: g.savedAmount + amount, updatedAt: now } : g))
    }));
    setContribGoal(null);
    notify(d.saved);
  };

  const handleSaveDebt = (debt: DebtRecord, logInitial: boolean, isEdit: boolean) => {
    const now = Date.now();
    commitLedger((prev) => {
      const nextDebts = isEdit ? prev.debts.map((item) => (item.id === debt.id ? debt : item)) : [debt, ...prev.debts];
      let nextTxs = prev.transactions;
      if (!isEdit && logInitial) {
        const initTx: Transaction = {
          id: uid('tx'),
          type: debt.kind === 'lent' ? 'debt_out' : 'debt_in',
          amount: debt.amount,
          fee: 0,
          walletId: debt.walletId,
          toWalletId: null,
          categoryId: null,
          title: `${debt.kind === 'lent' ? d.moneyLent : d.moneyBorrowed}: ${debt.person}`,
          date: debt.date,
          notes: debt.notes || '',
          receiptUrl: null,
          receiptName: null,
          recurringId: null,
          debtId: debt.id,
          goalId: null,
          isInitialDebt: true,
          createdAt: now,
          updatedAt: now
        };
        nextTxs = [initTx, ...nextTxs];
      }
      return { ...prev, debts: nextDebts, transactions: nextTxs };
    });
    setDebtDialogOpen(false);
    setEditingDebt(null);
    notify(d.saved);
  };

  const handleRepayDebt = (debt: DebtRecord, amount: number, walletId: string, date: string) => {
    const now = Date.now();
    const tx: Transaction = {
      id: uid('tx'),
      type: debt.kind === 'lent' ? 'debt_in' : 'debt_out',
      amount,
      fee: 0,
      walletId,
      toWalletId: null,
      categoryId: null,
      title: `${d.repaymentHistory}: ${debt.person}`,
      date,
      notes: '',
      receiptUrl: null,
      receiptName: null,
      recurringId: null,
      debtId: debt.id,
      goalId: null,
      isInitialDebt: false,
      createdAt: now,
      updatedAt: now
    };
    const st = debtStats(ledger, debt, today);
    const settled = st.remaining - amount <= 0;
    commitLedger((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
      debts: prev.debts.map((item) =>
        item.id === debt.id ? { ...item, paidAmount: st.paid + amount, status: settled ? 'settled' : 'active', updatedAt: now } : item
      )
    }));
    setRepayDebt(null);
    notify(d.saved);
  };

  const handleExportCsv = () => {
    const csv = buildCsv(filteredTxs, ledger.categories, ledger.wallets, lang);
    downloadFile(`kasa-operations-${month}.csv`, csv, 'text/csv;charset=utf-8');
    notify(d.toastExported);
  };

  const handleExportJson = () => {
    downloadFile(`kasa-backup-${today}.json`, JSON.stringify(ledger, null, 2), 'application/json');
    notify(d.toastExported);
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      setConfirmState({
        title: d.importJson,
        message: d.confirmImport,
        onConfirm: async () => {
          setConfirmState(null);
          try {
            const res = await fetch('/api/ledger', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ledger: parsed })
            });
            const data = await res.json().catch(() => ({} as { ledger?: Ledger }));
            if (!res.ok || !data.ledger) {
              notify(d.errBackup, true);
              return;
            }
            ledgerRef.current = data.ledger;
            setLedger(data.ledger);
            notify(d.toastImported);
          } catch {
            notify(d.errBackup, true);
          }
        }
      });
    } catch {
      notify(d.errBackup, true);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    window.location.assign('/');
  };

  const handleLangChange = (next: Lang) => {
    try {
      window.localStorage.setItem('kasa_lang', next);
    } catch {
      // Ignore.
    }
    commitLedger((prev) => ({ ...prev, settings: { ...prev.settings, lang: next } }));
  };

  const handleThemeChange = (pref: ThemePref) => {
    setTheme(pref);
    applyThemePreference(pref);
  };

  const renderTxRow = (tx: Transaction) => {
    const cat = tx.categoryId ? catMap.get(tx.categoryId) : undefined;
    const w = walletMap.get(tx.walletId);
    const toW = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
    const isIncome = tx.type === 'income' || tx.type === 'debt_in';
    const isOut = tx.type === 'expense' || tx.type === 'debt_out';
    const signStr = isIncome ? '+' : isOut ? '-' : '';
    const amtClass = isIncome ? 'text-income' : isOut ? 'text-expense' : 'muted';
    const subParts: string[] = [];
    if (cat) subParts.push(catDisplayName(cat, lang));
    if (tx.type === 'transfer' && toW) subParts.push(`${w?.name || ''} -> ${toW.name}`);
    else if (w) subParts.push(w.name);
    if (tx.fee > 0) subParts.push(`${d.feesLabel}: ${formatXAF(tx.fee)}`);

    return (
      <div key={tx.id} className="list-row" style={{ padding: 0 }}>
        <button
          type="button"
          className="list-row list-row-btn"
          style={{ borderBottom: 0, flex: 1 }}
          onClick={() => {
            setEditingTx(tx);
            setTxDialogOpen(true);
          }}
        >
          <div className="row-left">
            <span className="cat-box" style={{ color: cat?.color || (isIncome ? 'var(--income)' : isOut ? 'var(--ink)' : 'var(--brand)') }}>
              {cat ? (
                <CatIcon name={cat.icon} size={16} />
              ) : tx.type === 'transfer' || tx.type === 'goal_contrib' ? (
                <UiIcon name="transfer" size={16} />
              ) : isIncome ? (
                <UiIcon name="downLeft" size={16} />
              ) : (
                <UiIcon name="upRight" size={16} />
              )}
            </span>
            <div className="row-text">
              <div className="row-title">{tx.title}</div>
              <div className="row-sub">{subParts.join(' · ')}</div>
            </div>
          </div>
          <div className={`row-right ${amtClass}`}>
            {signStr}{formatXAF(tx.amount)}
          </div>
        </button>
        {tx.receiptUrl && (
          <button
            type="button"
            className="btn-icon"
            style={{ marginRight: 10 }}
            aria-label={d.viewReceipt}
            onClick={() => setLightbox({ url: tx.receiptUrl, name: tx.receiptName || d.viewReceipt })}
          >
            <UiIcon name="receipt" size={16} />
          </button>
        )}
      </div>
    );
  };

  const monthSwitcher = (
    <div className="month-nav no-print">
      <button type="button" className="btn-icon" aria-label={d.prevMonth} onClick={() => setMonth((m) => shiftMonth(m, -1))}>
        <UiIcon name="left" size={16} />
      </button>
      <span className="month-label">{monthLabel(month, lang)}</span>
      <button type="button" className="btn-icon" aria-label={d.nextMonth} onClick={() => setMonth((m) => shiftMonth(m, 1))}>
        <UiIcon name="right" size={16} />
      </button>
    </div>
  );

  const isCleanStart = ledger.transactions.length === 0 && totalBalance === 0;
  const year = new Date().getFullYear();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <Link
              href="/"
              className="brand-link"
              onClick={(e) => {
                e.preventDefault();
                setTab('home');
              }}
            >
              <KasaMark size={26} />
              <span>Kasa</span>
            </Link>
            <nav className="desktop-nav" aria-label="Main">
              {([
                ['home', d.navHome],
                ['tx', d.navTx],
                ['plan', d.navPlan],
                ['insights', d.navInsights]
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="nav-tab"
                  aria-current={tab === key ? 'page' : undefined}
                  onClick={() => setTab(key)}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="topbar-right">
            {syncState === 'saving' && <span className="sync-note">{d.saving}</span>}
            {syncState === 'saved' && <span className="sync-note">{d.saved}</span>}
            {syncState === 'error' && <span className="sync-note text-expense">{d.saveError}</span>}
            <button
              type="button"
              className="btn btn-primary btn-sm topbar-add-desktop"
              onClick={() => {
                setEditingTx(null);
                setTxDialogOpen(true);
              }}
            >
              <UiIcon name="plus" size={15} />
              <span>{d.addBtn}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              aria-current={tab === 'settings' ? 'page' : undefined}
              onClick={() => setTab('settings')}
              title={user.name}
            >
              <UiIcon name="user" size={15} />
              <span style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.name.split(' ')[0]}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {/* HOME TAB */}
        {tab === 'home' && (
          <div>
            <div className="page-head">
              <h1 className="page-title">{d.navHome}</h1>
              {monthSwitcher}
            </div>

            <section className="card balance-panel">
              <div className="balance-top">
                <div>
                  <div className="small muted">{d.totalBalance}</div>
                  <div className="balance-amount">{formatXAF(totalBalance)}</div>
                </div>
                <div className="row-wrap">
                  {isCleanStart && (
                    <button type="button" className="btn btn-sm" onClick={() => setStartBalOpen(true)}>
                      {d.setStartingBalances}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEditingTx(null);
                      setTxDialogOpen(true);
                    }}
                  >
                    <UiIcon name="plus" size={14} />
                    <span>{d.addFirstOp}</span>
                  </button>
                </div>
              </div>

              <div className="metrics-strip">
                <div className="metric-item">
                  <div className="metric-label">{d.incomeLabel}</div>
                  <div className="metric-val text-income">{formatXAF(metrics.income, true)}</div>
                </div>
                <div className="metric-item">
                  <div className="metric-label">{d.expenseLabel}</div>
                  <div className="metric-val text-expense">{formatXAF(metrics.expenses)}</div>
                </div>
                <div className="metric-item">
                  <div className="metric-label">{d.netLabel}</div>
                  <div className={`metric-val ${metrics.net > 0 ? 'text-income' : metrics.net < 0 ? 'text-expense' : ''}`}>
                    {formatXAF(metrics.net, true)}
                  </div>
                </div>
              </div>
            </section>

            <div className="home-grid">
              <section className="card">
                <div className="section-head">
                  <h2>{d.myAccounts}</h2>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStartBalOpen(true)}>
                    {d.edit}
                  </button>
                </div>
                <div className="list">
                  {activeWallets.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      className="list-row list-row-btn"
                      onClick={() => {
                        setEditingWallet(w);
                        setWalletDialogOpen(true);
                      }}
                    >
                      <div className="row-left">
                        <span className="color-mark" style={{ background: w.color }} />
                        <div className="row-text">
                          <div className="row-title">{w.name}</div>
                          <div className="row-sub">{d.walletTypes[w.type]}</div>
                        </div>
                      </div>
                      <div className="row-right">{formatXAF(walletBalance(ledger, w.id))}</div>
                    </button>
                  ))}
                </div>
              </section>

              <section className="card">
                <div className="section-head">
                  <h2>{d.recentOps}</h2>
                  {ledger.transactions.length > 0 && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTab('tx')}>
                      {d.seeAll}
                    </button>
                  )}
                </div>
                {recentTxs.length === 0 ? (
                  <div className="empty-state">
                    <h3>{d.emptyHomeTitle}</h3>
                    <p>{d.emptyHomeDesc}</p>
                    <div className="row-wrap" style={{ justifyContent: 'center' }}>
                      <button type="button" className="btn btn-sm" onClick={() => setStartBalOpen(true)}>
                        {d.setStartingBalances}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setEditingTx(null);
                          setTxDialogOpen(true);
                        }}
                      >
                        {d.addFirstOp}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="list">{recentTxs.map(renderTxRow)}</div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TRANSACTIONS TAB */}
        {tab === 'tx' && (
          <div>
            <div className="page-head">
              <h1 className="page-title">{d.navTx}</h1>
              <div className="row-wrap">
                {monthSwitcher}
                <button type="button" className="btn btn-sm" onClick={handleExportCsv} disabled={filteredTxs.length === 0}>
                  <UiIcon name="download" size={14} />
                  <span>{d.exportCsv}</span>
                </button>
              </div>
            </div>

            <div className="card">
              <div className="filter-bar">
                <div className="filter-search">
                  <UiIcon name="search" size={15} />
                  <input
                    type="search"
                    className="input"
                    aria-label={d.searchPlaceholder}
                    placeholder={d.searchPlaceholder}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select className="select filter-select" aria-label={d.typeLabel} value={filterType} onChange={(e) => setFilterType(e.target.value as 'all' | TxType)}>
                  <option value="all">{d.allTypes}</option>
                  <option value="expense">{d.expense}</option>
                  <option value="income">{d.income}</option>
                  <option value="transfer">{d.transfer}</option>
                  <option value="goal_contrib">{d.goalContrib}</option>
                  <option value="debt_out">{d.debtOut}</option>
                  <option value="debt_in">{d.debtIn}</option>
                </select>
                <select className="select filter-select" aria-label={d.accountLabel} value={filterWallet} onChange={(e) => setFilterWallet(e.target.value)}>
                  <option value="all">{d.allAccounts}</option>
                  {ledger.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
                <select className="select filter-select" aria-label={d.categoryLabel} value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
                  <option value="all">{d.allCategories}</option>
                  {ledger.categories.map((c) => <option key={c.id} value={c.id}>{catDisplayName(c, lang)}</option>)}
                </select>
                <select className="select filter-select" aria-label="Scope" value={filterScope} onChange={(e) => setFilterScope(e.target.value as 'month' | 'all')}>
                  <option value="month">{d.scopeMonth}</option>
                  <option value="all">{d.scopeAll}</option>
                </select>
                <button
                  type="button"
                  className="chip"
                  style={{ height: 36 }}
                  aria-pressed={filterReceipt}
                  onClick={() => setFilterReceipt((v) => !v)}
                >
                  <UiIcon name="receipt" size={14} />
                  <span>{d.withReceipt}</span>
                </button>
              </div>

              <div className="row-between small muted" style={{ padding: '10px 18px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
                <span>{filteredTxs.length} {d.itemsCount}</span>
                <div className="row-wrap tabular">
                  <span className="text-income">{d.inflows}: +{formatXAF(filteredTotals.inflows)}</span>
                  <span className="text-expense">{d.outflows}: -{formatXAF(filteredTotals.outflows)}</span>
                  {filteredTotals.fees > 0 && <span>{d.feesLabel}: {formatXAF(filteredTotals.fees)}</span>}
                </div>
              </div>

              {groupedTxs.length === 0 ? (
                <div className="empty-state">
                  <h3>{d.noOpsTitle}</h3>
                  <p>{d.noOpsDesc}</p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEditingTx(null);
                      setTxDialogOpen(true);
                    }}
                  >
                    <UiIcon name="plus" size={14} />
                    <span>{d.addFirstOp}</span>
                  </button>
                </div>
              ) : (
                <div>
                  {groupedTxs.map((g) => (
                    <div key={g.date}>
                      <div className="date-group-head">
                        <span>{formatDateLabel(g.date, today, yesterday, lang)}</span>
                        <span>{g.items.length}</span>
                      </div>
                      <div className="list">{g.items.map(renderTxRow)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PLAN TAB */}
        {tab === 'plan' && (
          <div className="stack">
            <div className="page-head" style={{ marginBottom: 4 }}>
              <h1 className="page-title">{d.navPlan}</h1>
              {monthSwitcher}
            </div>

            <div className="seg" role="tablist" aria-label={d.navPlan} style={{ flexWrap: 'wrap', alignSelf: 'flex-start' }}>
              {([
                ['budgets', d.planBudgets],
                ['bills', d.planBills],
                ['goals', d.planGoals],
                ['debts', d.planDebts]
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={planTab === key}
                  className="seg-btn"
                  onClick={() => setPlanTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* BUDGETS */}
            {planTab === 'budgets' && (() => {
              const overall = ledger.settings.overallMonthlyBudget;
              const spentAll = metrics.expenses;
              const pct = overall > 0 ? Math.min(100, Math.round((spentAll / overall) * 100)) : 0;
              const stateCls = overall > 0 ? (spentAll > overall ? 'over' : spentAll >= overall * 0.8 ? 'near' : 'ok') : '';
              const [y, m] = month.split('-').map(Number);
              const daysInMonth = new Date(y, m, 0).getDate();
              const isCurrentMonth = month === today.slice(0, 7);
              const daysLeft = isCurrentMonth ? Math.max(1, daysInMonth - Number(today.slice(8, 10)) + 1) : daysInMonth;
              const remOverall = overall - spentAll;
              return (
                <div className="stack">
                  <section className="card card-pad">
                    <div className="row-between" style={{ flexWrap: 'wrap' }}>
                      <div>
                        <div className="small muted">{d.overallBudget}</div>
                        <div className="tabular" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
                          {formatXAF(spentAll)} / {formatXAF(overall)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setBudgetDialogState({ open: true, mode: 'overall', editing: null })}
                      >
                        {d.editBudget}
                      </button>
                    </div>
                    {overall > 0 && (
                      <>
                        <div className="progress"><div className={`progress-fill ${stateCls}`} style={{ width: `${pct}%` }} /></div>
                        <div className="row-between small muted" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                          <span className="tabular">
                            {remOverall >= 0 ? `${formatXAF(remOverall)} ${d.remaining}` : `${d.overspent} ${formatXAF(Math.abs(remOverall))}`}
                          </span>
                          {remOverall > 0 && isCurrentMonth && (
                            <span className="tabular">
                              {d.safeDaily}: {formatXAF(Math.floor(remOverall / daysLeft))} ({daysLeft} {d.daysLeft})
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </section>

                  <section className="card">
                    <div className="section-head" style={{ flexWrap: 'wrap' }}>
                      <h2>{d.planBudgets} ({monthLabel(month, lang)})</h2>
                      <div className="row-wrap">
                        <button type="button" className="btn btn-sm" onClick={handleCopyPrevMonthBudgets}>
                          {d.copyPrevMonth}
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setBudgetDialogState({ open: true, mode: 'category', editing: null })}
                        >
                          <UiIcon name="plus" size={14} />
                          <span>{d.addBudget}</span>
                        </button>
                      </div>
                    </div>
                    {monthBudgets.length === 0 ? (
                      <div className="empty-state">
                        <h3>{d.noBudgetsTitle}</h3>
                        <p>{d.noBudgetsDesc}</p>
                      </div>
                    ) : (
                      <div className="list">
                        {monthBudgets.map((b) => {
                          const cat = catMap.get(b.categoryId);
                          const spent = categorySpentInMonth(ledger, b.categoryId, month);
                          const p = b.limit > 0 ? Math.min(100, Math.round((spent / b.limit) * 100)) : 0;
                          const st = spent > b.limit ? 'over' : spent >= b.limit * 0.8 ? 'near' : 'ok';
                          const statusLabel = st === 'over' ? d.statusOver : st === 'near' ? d.statusNear : d.statusOk;
                          return (
                            <div key={b.id} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                              <div className="row-between">
                                <div className="row-left">
                                  <span className="cat-box" style={{ color: cat?.color || 'var(--ink)' }}>
                                    <CatIcon name={cat?.icon || 'tag'} size={16} />
                                  </span>
                                  <div className="row-text">
                                    <div className="row-title">{cat ? catDisplayName(cat, lang) : b.categoryId}</div>
                                    <div className="row-sub tabular">{formatXAF(spent)} / {formatXAF(b.limit)}</div>
                                  </div>
                                </div>
                                <div className="row-wrap">
                                  <span className={`tag tag-${st}`}>{statusLabel}</span>
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    onClick={() => setBudgetDialogState({ open: true, mode: 'category', editing: b })}
                                  >
                                    {d.edit}
                                  </button>
                                </div>
                              </div>
                              <div className="progress" style={{ marginTop: 2 }}>
                                <div className={`progress-fill ${st}`} style={{ width: `${p}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              );
            })()}

            {/* BILLS */}
            {planTab === 'bills' && (
              <section className="card">
                <div className="section-head" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <h2>{d.planBills}</h2>
                    {ledger.recurring.length > 0 && (
                      <div className="small muted tabular">{d.monthlyTotal}: {formatXAF(monthlyBillTotal)}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEditingRec(null);
                      setRecDialogOpen(true);
                    }}
                  >
                    <UiIcon name="plus" size={14} />
                    <span>{d.addBill}</span>
                  </button>
                </div>
                {ledger.recurring.length === 0 ? (
                  <div className="empty-state">
                    <h3>{d.noBillsTitle}</h3>
                    <p>{d.noBillsDesc}</p>
                  </div>
                ) : (
                  <div className="list">
                    {[...ledger.recurring]
                      .sort((a, b) => Number(b.active) - Number(a.active) || a.nextDueDate.localeCompare(b.nextDueDate))
                      .map((r) => {
                        const diff = diffDays(today, r.nextDueDate);
                        const statusText = !r.active
                          ? d.pause
                          : diff < 0
                            ? `${d.overdueBy} ${Math.abs(diff)} ${d.daysShort}`
                            : diff === 0
                              ? d.dueToday
                              : `${d.dueIn} ${diff} ${d.daysShort}`;
                        const tagCls = !r.active ? '' : diff < 0 ? 'tag-over' : diff <= 5 ? 'tag-near' : 'tag-ok';
                        return (
                          <div key={r.id} className="list-row" style={{ flexWrap: 'wrap' }}>
                            <div className="row-left">
                              <div className="row-text">
                                <div className="row-title">{r.title}</div>
                                <div className="row-sub tabular">
                                  {formatXAF(r.amount)} · {d.freq[r.frequency]} · {r.nextDueDate}
                                </div>
                              </div>
                            </div>
                            <div className="row-wrap">
                              <span className={`tag ${tagCls}`}>{statusText}</span>
                              {r.active && (
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => setPayingRec(r)}>
                                  {d.markPaid}
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() =>
                                  commitLedger((prev) => ({
                                    ...prev,
                                    recurring: prev.recurring.map((x) => (x.id === r.id ? { ...x, active: !x.active, updatedAt: Date.now() } : x))
                                  }))
                                }
                              >
                                {r.active ? d.pause : d.resume}
                              </button>
                              <button
                                type="button"
                                className="btn-icon"
                                aria-label={d.edit}
                                onClick={() => {
                                  setEditingRec(r);
                                  setRecDialogOpen(true);
                                }}
                              >
                                <UiIcon name="edit" size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon text-expense"
                                aria-label={d.delete}
                                onClick={() =>
                                  setConfirmState({
                                    title: d.delete,
                                    message: d.confirmDeleteBill,
                                    danger: true,
                                    onConfirm: () => {
                                      setConfirmState(null);
                                      commitLedger((prev) => ({ ...prev, recurring: prev.recurring.filter((x) => x.id !== r.id) }));
                                      notify(d.toastDeleted);
                                    }
                                  })
                                }
                              >
                                <UiIcon name="trash" size={15} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </section>
            )}

            {/* GOALS */}
            {planTab === 'goals' && (
              <section className="card">
                <div className="section-head">
                  <h2>{d.planGoals}</h2>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEditingGoal(null);
                      setGoalDialogOpen(true);
                    }}
                  >
                    <UiIcon name="plus" size={14} />
                    <span>{d.addGoal}</span>
                  </button>
                </div>
                {ledger.goals.length === 0 ? (
                  <div className="empty-state">
                    <h3>{d.noGoalsTitle}</h3>
                    <p>{d.noGoalsDesc}</p>
                  </div>
                ) : (
                  <div className="list">
                    {ledger.goals.map((g) => {
                      const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
                      const reached = g.savedAmount >= g.targetAmount;
                      let monthlyNeeded = 0;
                      if (!reached && g.targetDate && g.targetDate > today) {
                        const monthsLeft = Math.max(1, diffDays(today, g.targetDate) / 30);
                        monthlyNeeded = Math.ceil((g.targetAmount - g.savedAmount) / monthsLeft);
                      }
                      return (
                        <div key={g.id} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                          <div className="row-between" style={{ flexWrap: 'wrap' }}>
                            <div className="row-left">
                              <span className="color-mark" style={{ background: g.color }} />
                              <div className="row-text">
                                <div className="row-title">{g.name}</div>
                                <div className="row-sub tabular">
                                  {formatXAF(g.savedAmount)} / {formatXAF(g.targetAmount)} ({pct}%)
                                  {monthlyNeeded > 0 ? ` · ${formatXAF(monthlyNeeded)}${d.perMonthNeeded}` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="row-wrap">
                              {reached && <span className="tag tag-ok">{d.goalReached}</span>}
                              {!reached && (
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => setContribGoal(g)}>
                                  {d.contribute}
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn-icon"
                                aria-label={d.edit}
                                onClick={() => {
                                  setEditingGoal(g);
                                  setGoalDialogOpen(true);
                                }}
                              >
                                <UiIcon name="edit" size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon text-expense"
                                aria-label={d.delete}
                                onClick={() =>
                                  setConfirmState({
                                    title: d.delete,
                                    message: d.confirmDeleteGoal,
                                    danger: true,
                                    onConfirm: () => {
                                      setConfirmState(null);
                                      commitLedger((prev) => ({ ...prev, goals: prev.goals.filter((x) => x.id !== g.id) }));
                                      notify(d.toastDeleted);
                                    }
                                  })
                                }
                              >
                                <UiIcon name="trash" size={15} />
                              </button>
                            </div>
                          </div>
                          <div className="progress" style={{ marginTop: 2 }}>
                            <div className={`progress-fill ${reached ? 'ok' : ''}`} style={{ width: `${pct}%`, background: reached ? undefined : g.color }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* DEBTS */}
            {planTab === 'debts' && (() => {
              const totalLentRem = ledger.debts.filter((x) => x.kind === 'lent').reduce((s, x) => s + debtStats(ledger, x, today).remaining, 0);
              const totalBorRem = ledger.debts.filter((x) => x.kind === 'borrowed').reduce((s, x) => s + debtStats(ledger, x, today).remaining, 0);
              return (
                <div className="stack">
                  <div className="form-grid-2">
                    <div className="card card-pad">
                      <div className="small muted">{d.moneyLent}</div>
                      <div className="tabular text-income" style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>
                        {formatXAF(totalLentRem)}
                      </div>
                    </div>
                    <div className="card card-pad">
                      <div className="small muted">{d.moneyBorrowed}</div>
                      <div className="tabular text-expense" style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>
                        {formatXAF(totalBorRem)}
                      </div>
                    </div>
                  </div>

                  <section className="card">
                    <div className="section-head">
                      <h2>{d.planDebts}</h2>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setEditingDebt(null);
                          setDebtDialogOpen(true);
                        }}
                      >
                        <UiIcon name="plus" size={14} />
                        <span>{d.addDebt}</span>
                      </button>
                    </div>
                    {ledger.debts.length === 0 ? (
                      <div className="empty-state">
                        <h3>{d.noDebtsTitle}</h3>
                        <p>{d.noDebtsDesc}</p>
                      </div>
                    ) : (
                      <div className="list">
                        {ledger.debts.map((debt) => {
                          const st = debtStats(ledger, debt, today);
                          const contactLink = parseContactLink(debt.contact);
                          return (
                            <div key={debt.id} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                              <div className="row-between" style={{ flexWrap: 'wrap' }}>
                                <div className="row-left">
                                  <div className="row-text">
                                    <div className="row-title">
                                      {debt.person}{' '}
                                      <span className={`tag ${debt.kind === 'lent' ? 'tag-ok' : 'tag-over'}`}>
                                        {debt.kind === 'lent' ? d.moneyLent : d.moneyBorrowed}
                                      </span>
                                    </div>
                                    <div className="row-sub tabular">
                                      {formatXAF(st.paid)} / {formatXAF(debt.amount)}
                                      {debt.dueDate ? ` · ${d.dueDateLabel}: ${debt.dueDate}` : ''}
                                      {contactLink ? (
                                        <>
                                          {' · '}
                                          <a href={contactLink.href}>{contactLink.label}</a>
                                        </>
                                      ) : debt.contact ? ` · ${debt.contact}` : ''}
                                    </div>
                                  </div>
                                </div>
                                <div className="row-wrap">
                                  {st.settled ? (
                                    <span className="tag tag-ok">{d.settled}</span>
                                  ) : (
                                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setRepayDebt(debt)}>
                                      {d.recordRepayment}
                                    </button>
                                  )}
                                  {st.overdue && <span className="tag tag-over">{d.overdueBy}</span>}
                                  <button
                                    type="button"
                                    className="btn-icon"
                                    aria-label={d.edit}
                                    onClick={() => {
                                      setEditingDebt(debt);
                                      setDebtDialogOpen(true);
                                    }}
                                  >
                                    <UiIcon name="edit" size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-icon text-expense"
                                    aria-label={d.delete}
                                    onClick={() =>
                                      setConfirmState({
                                        title: d.delete,
                                        message: d.confirmDeleteDebt,
                                        danger: true,
                                        onConfirm: () => {
                                          setConfirmState(null);
                                          commitLedger((prev) => ({
                                            ...prev,
                                            debts: prev.debts.filter((x) => x.id !== debt.id),
                                            transactions: prev.transactions.filter((tx) => tx.debtId !== debt.id)
                                          }));
                                          notify(d.toastDeleted);
                                        }
                                      })
                                    }
                                  >
                                    <UiIcon name="trash" size={15} />
                                  </button>
                                </div>
                              </div>
                              <div className="progress" style={{ marginTop: 2 }}>
                                <div className={`progress-fill ${st.settled ? 'ok' : st.overdue ? 'over' : ''}`} style={{ width: `${st.pct}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              );
            })()}
          </div>
        )}

        {/* INSIGHTS TAB */}
        {tab === 'insights' && (
          <div className="stack">
            <div className="page-head" style={{ marginBottom: 4 }}>
              <h1 className="page-title">{d.navInsights}</h1>
              <div className="row-wrap">
                {monthSwitcher}
                <button type="button" className="btn btn-sm no-print" onClick={() => window.print()}>
                  <UiIcon name="printer" size={14} />
                  <span>{d.printReport}</span>
                </button>
              </div>
            </div>

            <div className="chart-grid">
              <section className="card card-pad">
                <h2 style={{ margin: '0 0 14px', fontSize: 15 }}>{d.incomeVsExpense}</h2>
                <SixMonthBarChart data={sixMonthData} incomeLabel={d.incomeLabel} expenseLabel={d.expenseLabel} />
              </section>
              <section className="card card-pad">
                <h2 style={{ margin: '0 0 14px', fontSize: 15 }}>{d.spendingByCategory}</h2>
                <CategoryDonutChart slices={donutSlices} emptyLabel={d.noExpensesMonth} />
              </section>
            </div>

            <section className="card">
              <div className="section-head">
                <h2>{d.accountFlows}</h2>
                <span className="small muted tabular">{d.savingsRate}: {metrics.savingsRate}%</span>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{d.accountLabel}</th>
                      <th className="num">{d.inflows}</th>
                      <th className="num">{d.outflows}</th>
                      <th className="num">{d.feesLabel}</th>
                      <th className="num">{d.totalBalance}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.wallets.map((w) => {
                      const f = metrics.byWallet[w.id] || { in: 0, out: 0, fees: 0 };
                      return (
                        <tr key={w.id}>
                          <td>{w.name}{w.archived ? ` (${d.archived})` : ''}</td>
                          <td className="num text-income">{formatXAF(f.in)}</td>
                          <td className="num text-expense">{formatXAF(f.out)}</td>
                          <td className="num muted">{formatXAF(f.fees)}</td>
                          <td className="num" style={{ fontWeight: 600 }}>{formatXAF(walletBalance(ledger, w.id))}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card card-pad">
              <div className="row-between">
                <h2 style={{ margin: 0, fontSize: 15 }}>{d.feesBreakdown}</h2>
                <span className="tabular" style={{ fontWeight: 600 }}>{formatXAF(metrics.totalFees)}</span>
              </div>
              {metrics.totalFees === 0 && (
                <p className="small muted" style={{ margin: '8px 0 0' }}>{d.noFeesMonth}</p>
              )}
            </section>
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === 'settings' && (
          <SettingsView
            user={user}
            ledger={ledger}
            lang={lang}
            theme={theme}
            onThemeChange={handleThemeChange}
            onLangChange={handleLangChange}
            onToggleIncludeFees={(val) =>
              commitLedger((prev) => ({ ...prev, settings: { ...prev.settings, includeFeesInExpenses: val } }))
            }
            onProfileUpdated={setUser}
            onAddWallet={() => {
              setEditingWallet(null);
              setWalletDialogOpen(true);
            }}
            onEditWallet={(w) => {
              setEditingWallet(w);
              setWalletDialogOpen(true);
            }}
            onToggleArchiveWallet={handleToggleArchiveWallet}
            onOpenCategories={() => setCatsOpen(true)}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onRequestReset={() =>
              setConfirmState({
                title: d.resetData,
                message: d.confirmResetData,
                danger: true,
                onConfirm: () => {
                  setConfirmState(null);
                  commitLedger(() => createEmptyLedger(lang));
                  notify(d.toastReset);
                }
              })
            }
            onLogout={handleLogout}
            onAccountDeleted={() => window.location.assign('/')}
            notify={notify}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>© {year} Kasa</span>
          <nav className="footer-links" aria-label="Links">
            <Link href="/faq">{d.footerFaq}</Link>
            <Link href="/privacy">{d.footerPrivacy}</Link>
            <Link href="/terms">{d.footerTerms}</Link>
          </nav>
        </div>
      </footer>

      {/* Mobile bottom nav */}
      <nav className="bottom-nav no-print" aria-label="Mobile">
        <button type="button" className="bnav-btn" aria-current={tab === 'home' ? 'page' : undefined} onClick={() => setTab('home')}>
          <UiIcon name="home" size={18} />
          <span>{d.navHome}</span>
        </button>
        <button type="button" className="bnav-btn" aria-current={tab === 'tx' ? 'page' : undefined} onClick={() => setTab('tx')}>
          <UiIcon name="list" size={18} />
          <span>{d.navTx}</span>
        </button>
        <button
          type="button"
          className="bnav-add"
          aria-label={d.addOpTitle}
          onClick={() => {
            setEditingTx(null);
            setTxDialogOpen(true);
          }}
        >
          <UiIcon name="plus" size={20} />
        </button>
        <button type="button" className="bnav-btn" aria-current={tab === 'plan' ? 'page' : undefined} onClick={() => setTab('plan')}>
          <UiIcon name="plan" size={18} />
          <span>{d.navPlan}</span>
        </button>
        <button type="button" className="bnav-btn" aria-current={tab === 'insights' ? 'page' : undefined} onClick={() => setTab('insights')}>
          <UiIcon name="chart" size={18} />
          <span>{d.navInsights}</span>
        </button>
      </nav>

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="toast-wrap" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={t.isError ? 'toast toast-error' : 'toast'}>
              <span>{t.message}</span>
              <div className="row-wrap" style={{ flexShrink: 0 }}>
                {t.undo && (
                  <button
                    type="button"
                    className="toast-btn"
                    onClick={() => {
                      t.undo?.();
                      dismissToast(t.id);
                    }}
                  >
                    {d.undo}
                  </button>
                )}
                {t.retry && (
                  <button
                    type="button"
                    className="toast-btn"
                    onClick={() => {
                      t.retry?.();
                      dismissToast(t.id);
                    }}
                  >
                    {d.retry}
                  </button>
                )}
                <button
                  type="button"
                  className="toast-btn"
                  aria-label={d.close}
                  onClick={() => dismissToast(t.id)}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialogs */}
      <TransactionDialog
        open={txDialogOpen}
        onClose={() => { setTxDialogOpen(false); setEditingTx(null); }}
        ledger={ledger}
        lang={lang}
        editingTx={editingTx}
        onSave={handleSaveTx}
        onDelete={handleDeleteTx}
        onOpenCategories={() => setCatsOpen(true)}
      />
      <StartingBalancesDialog
        open={startBalOpen}
        onClose={() => setStartBalOpen(false)}
        ledger={ledger}
        lang={lang}
        onSave={handleSaveStartingBalances}
      />
      <WalletDialog
        open={walletDialogOpen}
        onClose={() => { setWalletDialogOpen(false); setEditingWallet(null); }}
        lang={lang}
        editing={editingWallet}
        onSave={handleSaveWallet}
      />
      <BudgetDialog
        open={budgetDialogState.open}
        onClose={() => setBudgetDialogState({ open: false, mode: 'category', editing: null })}
        ledger={ledger}
        lang={lang}
        month={month}
        mode={budgetDialogState.mode}
        editing={budgetDialogState.editing}
        onSaveOverall={handleSaveOverallBudget}
        onSaveCategory={handleSaveCategoryBudget}
        onDeleteCategoryBudget={handleDeleteCategoryBudget}
      />
      <CategoriesDialog
        open={catsOpen}
        onClose={() => setCatsOpen(false)}
        ledger={ledger}
        lang={lang}
        onSaveCategory={handleSaveCategory}
        onDeleteCategory={handleDeleteCategory}
      />
      <RecurringDialog
        open={recDialogOpen}
        onClose={() => { setRecDialogOpen(false); setEditingRec(null); }}
        ledger={ledger}
        lang={lang}
        editing={editingRec}
        onSave={handleSaveRecurring}
      />
      <PayRecurringDialog
        open={Boolean(payingRec)}
        onClose={() => setPayingRec(null)}
        ledger={ledger}
        lang={lang}
        bill={payingRec}
        onConfirm={handleConfirmPayRecurring}
      />
      <GoalDialog
        open={goalDialogOpen}
        onClose={() => { setGoalDialogOpen(false); setEditingGoal(null); }}
        ledger={ledger}
        lang={lang}
        editing={editingGoal}
        onSave={handleSaveGoal}
      />
      <ContributeDialog
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        ledger={ledger}
        lang={lang}
        goal={contribGoal}
        onContribute={handleContributeGoal}
      />
      <DebtDialog
        open={debtDialogOpen}
        onClose={() => { setDebtDialogOpen(false); setEditingDebt(null); }}
        ledger={ledger}
        lang={lang}
        editing={editingDebt}
        onSave={handleSaveDebt}
      />
      <RepayDialog
        open={Boolean(repayDebt)}
        onClose={() => setRepayDebt(null)}
        ledger={ledger}
        lang={lang}
        debt={repayDebt}
        onRepay={handleRepayDebt}
      />
      <ReceiptLightboxDialog
        url={lightbox.url}
        name={lightbox.name}
        onClose={() => setLightbox({ url: null, name: '' })}
        closeLabel={d.close}
        title={d.viewReceipt}
      />
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={d.confirm}
        cancelLabel={d.cancel}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onClose={() => setConfirmState(null)}
      />
    </div>
  );
}
