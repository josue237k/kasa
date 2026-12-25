import type { Category, Lang, Ledger, Wallet } from './types';

export const ACCOUNT_PALETTE = [
  '#1A4D8F',
  '#2F6F5E',
  '#A16207',
  '#B45309',
  '#4F4670',
  '#9D3C54',
  '#236B78',
  '#4B5563'
] as const;

export function defaultCategories(): Category[] {
  const now = Date.now();
  return [
    { id: 'cat_food', nameFr: 'Alimentation', nameEn: 'Food', type: 'expense', icon: 'cart', color: '#2F6F5E', isDefault: true, updatedAt: now },
    { id: 'cat_transport', nameFr: 'Transport', nameEn: 'Transport', type: 'expense', icon: 'car', color: '#1A4D8F', isDefault: true, updatedAt: now },
    { id: 'cat_housing', nameFr: 'Logement & factures', nameEn: 'Housing & bills', type: 'expense', icon: 'home', color: '#4F4670', isDefault: true, updatedAt: now },
    { id: 'cat_telecom', nameFr: 'Crédit & internet', nameEn: 'Phone & data', type: 'expense', icon: 'wifi', color: '#A16207', isDefault: true, updatedAt: now },
    { id: 'cat_dining', nameFr: 'Restauration', nameEn: 'Dining', type: 'expense', icon: 'utensils', color: '#9D3C54', isDefault: true, updatedAt: now },
    { id: 'cat_health', nameFr: 'Santé', nameEn: 'Health', type: 'expense', icon: 'health', color: '#236B78', isDefault: true, updatedAt: now },
    { id: 'cat_shopping', nameFr: 'Achats', nameEn: 'Shopping', type: 'expense', icon: 'bag', color: '#5B4B8A', isDefault: true, updatedAt: now },
    { id: 'cat_family', nameFr: 'Famille', nameEn: 'Family', type: 'expense', icon: 'users', color: '#B45309', isDefault: true, updatedAt: now },
    { id: 'cat_leisure', nameFr: 'Loisirs', nameEn: 'Leisure', type: 'expense', icon: 'film', color: '#2F6A8A', isDefault: true, updatedAt: now },
    { id: 'cat_salary', nameFr: 'Salaire', nameEn: 'Salary', type: 'income', icon: 'briefcase', color: '#1A4D8F', isDefault: true, updatedAt: now },
    { id: 'cat_freelance', nameFr: 'Activité', nameEn: 'Freelance', type: 'income', icon: 'laptop', color: '#2F6F5E', isDefault: true, updatedAt: now },
    { id: 'cat_other_in', nameFr: 'Autre revenu', nameEn: 'Other income', type: 'income', icon: 'plus', color: '#4B5563', isDefault: true, updatedAt: now }
  ];
}

export function defaultWallets(lang: Lang = 'fr'): Wallet[] {
  const now = Date.now();
  return [
    { id: 'w_cash', name: lang === 'en' ? 'Cash' : 'Espèces', type: 'cash', openingBalance: 0, color: ACCOUNT_PALETTE[1], accountHint: '', archived: false, createdAt: now, updatedAt: now },
    { id: 'w_bank', name: lang === 'en' ? 'Bank' : 'Banque', type: 'bank', openingBalance: 0, color: ACCOUNT_PALETTE[0], accountHint: '', archived: false, createdAt: now, updatedAt: now },
    { id: 'w_momo', name: 'MTN MoMo', type: 'momo', openingBalance: 0, color: ACCOUNT_PALETTE[2], accountHint: '', archived: false, createdAt: now, updatedAt: now },
    { id: 'w_om', name: 'Orange Money', type: 'om', openingBalance: 0, color: ACCOUNT_PALETTE[3], accountHint: '', archived: false, createdAt: now, updatedAt: now }
  ];
}

export function createEmptyLedger(lang: Lang = 'fr'): Ledger {
  return {
    version: 1,
    settings: {
      currency: 'XAF',
      lang,
      overallMonthlyBudget: 0,
      includeFeesInExpenses: true
    },
    wallets: defaultWallets(lang),
    categories: defaultCategories(),
    transactions: [],
    budgets: [],
    recurring: [],
    goals: [],
    debts: [],
    updatedAt: Date.now()
  };
}
