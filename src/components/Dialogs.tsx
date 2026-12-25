'use client';

import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import {
  catDisplayName,
  debtStats,
  formatXAF,
  todayISO,
  uid
} from '@/lib/accounting';
import { ACCOUNT_PALETTE } from '@/lib/defaults';
import { getDict } from '@/lib/i18n';
import { CAT_ICON_KEYS, CatIcon, UiIcon } from '@/lib/icons';
import type {
  Budget,
  Category,
  CategoryType,
  DebtKind,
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
} from '@/lib/types';
import { isValidDateISO, MAX_AMOUNT, MAX_FEE, MAX_OPENING_BAL, safeReceiptUrl } from '@/lib/validate';

async function compressReceiptImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  if (typeof window === 'undefined' || !('createImageBitmap' in window)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.8)
    );
    if (!blob || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'receipt';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export function TransactionDialog({
  open,
  onClose,
  ledger,
  lang,
  editingTx,
  onSave,
  onDelete,
  onOpenCategories
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  editingTx: Transaction | null;
  onSave: (tx: Transaction, isEdit: boolean) => void;
  onDelete: (tx: Transaction) => void;
  onOpenCategories: () => void;
}) {
  const d = getDict(lang);
  const activeWallets = ledger.wallets.filter((w) => !w.archived);
  const fallbackWalletId = activeWallets[0]?.id || ledger.wallets[0]?.id || '';

  const [txType, setTxType] = useState<TxType>('expense');
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState('');
  const [walletId, setWalletId] = useState(fallbackWalletId);
  const [toWalletId, setToWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTx) {
      setTxType(editingTx.type);
      setAmount(String(editingTx.amount));
      setFee(editingTx.fee > 0 ? String(editingTx.fee) : '');
      setWalletId(editingTx.walletId);
      setToWalletId(editingTx.toWalletId || '');
      setCategoryId(editingTx.categoryId || '');
      setTitle(editingTx.title);
      setDate(editingTx.date);
      setNotes(editingTx.notes || '');
      setReceiptUrl(editingTx.receiptUrl || '');
      setReceiptName(editingTx.receiptName || '');
    } else {
      const defCat = ledger.categories.find((c) => c.type === 'expense')?.id || '';
      const secondWallet = activeWallets[1]?.id || '';
      setTxType('expense');
      setAmount('');
      setFee('');
      setWalletId(fallbackWalletId);
      setToWalletId(secondWallet);
      setCategoryId(defCat);
      setTitle('');
      setDate(todayISO());
      setNotes('');
      setReceiptUrl('');
      setReceiptName('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingTx?.id]);

  const catList = ledger.categories.filter((c) =>
    txType === 'income' ? c.type === 'income' : c.type === 'expense'
  );

  const handleTypeSwitch = (next: TxType) => {
    setTxType(next);
    setError('');
    if (next === 'expense' || next === 'income') {
      const valid = ledger.categories.some((c) => c.id === categoryId && c.type === next);
      if (!valid) {
        setCategoryId(ledger.categories.find((c) => c.type === next)?.id || '');
      }
    } else if (next === 'transfer' && (!toWalletId || toWalletId === walletId)) {
      const other = activeWallets.find((w) => w.id !== walletId);
      setToWalletId(other?.id || '');
    }
  };

  const bumpAmount = (delta: number) => {
    const cur = Math.max(0, Math.round(Number(amount) || 0));
    setAmount(String(cur + delta));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;
    setError('');
    setUploading(true);
    try {
      const compressed = await compressReceiptImage(rawFile);
      if (compressed.size > 2 * 1024 * 1024) {
        setError(d.errReceiptUpload);
        setUploading(false);
        return;
      }
      const fd = new FormData();
      fd.append('file', compressed);
      const res = await fetch('/api/receipts', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({} as { url?: string; name?: string }));
      if (!res.ok || !data.url) {
        setError(d.errReceiptUpload);
        setUploading(false);
        return;
      }
      setReceiptUrl(data.url);
      setReceiptName(data.name || rawFile.name);
    } catch {
      setError(d.errReceiptUpload);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    if (!walletId) {
      setError(d.errNoAccount);
      return;
    }
    const amt = Math.round(Number(amount));
    const feeVal = Math.round(Number(fee) || 0);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError(d.errAmount);
      return;
    }
    if (amt > MAX_AMOUNT || feeVal < 0 || feeVal > MAX_FEE) {
      setError(d.errAmountMax);
      return;
    }
    if (txType === 'transfer' && (!toWalletId || toWalletId === walletId)) {
      setError(d.errSameWallet);
      return;
    }
    if (!isValidDateISO(date)) {
      setError(d.errDate);
      return;
    }
    const cleanedReceipt = receiptUrl.trim();
    const safeRec = cleanedReceipt ? safeReceiptUrl(cleanedReceipt) : '';
    if (cleanedReceipt && !safeRec) {
      setError(d.errReceiptUrl);
      return;
    }

    const catObj = ledger.categories.find((c) => c.id === categoryId);
    const defaultTitle =
      txType === 'transfer'
        ? d.transfer
        : txType === 'debt_out'
          ? d.debtOut
          : txType === 'debt_in'
            ? d.debtIn
            : txType === 'goal_contrib'
              ? d.goalContrib
              : catDisplayName(catObj, lang) || (txType === 'income' ? d.income : d.expense);

    const now = Date.now();
    const tx: Transaction = {
      id: editingTx ? editingTx.id : uid('tx'),
      type: txType,
      amount: amt,
      fee: feeVal,
      walletId,
      toWalletId: txType === 'transfer' || txType === 'goal_contrib' ? (toWalletId || null) : null,
      categoryId: txType === 'expense' || txType === 'income' ? (categoryId || null) : null,
      title: title.trim() || defaultTitle,
      date,
      notes: notes.trim(),
      receiptUrl: safeRec || null,
      receiptName: safeRec ? (receiptName.trim() || 'receipt') : null,
      recurringId: editingTx?.recurringId || null,
      debtId: editingTx?.debtId || null,
      goalId: editingTx?.goalId || null,
      isInitialDebt: editingTx?.isInitialDebt || false,
      createdAt: editingTx?.createdAt || now,
      updatedAt: now
    };
    onSave(tx, Boolean(editingTx));
  };

  const canSwitchType = !editingTx || ['expense', 'income', 'transfer'].includes(editingTx.type);
  const walletOptions = ledger.wallets.filter((w) => !w.archived || w.id === walletId || w.id === toWalletId);
  const hasExtraOpen = Boolean(editingTx && (editingTx.fee > 0 || editingTx.notes || editingTx.receiptUrl || editingTx.date !== todayISO()));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTx ? d.editOpTitle : d.addOpTitle}
      closeLabel={d.close}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          {canSwitchType && (
            <div className="seg seg-block" role="tablist" aria-label={d.typeLabel}>
              {(['expense', 'income', 'transfer'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={txType === t}
                  className="seg-btn"
                  onClick={() => handleTypeSwitch(t)}
                >
                  {t === 'expense' ? d.expense : t === 'income' ? d.income : d.transfer}
                </button>
              ))}
            </div>
          )}

          <div className="field">
            <label htmlFor="tx-amount">{d.amountLabel}</label>
            <input
              id="tx-amount"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              className="input input-amount"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
              required
            />
            <div className="chip-row">
              {[500, 1000, 5000, 10000].map((val) => (
                <button
                  key={val}
                  type="button"
                  className="chip"
                  onClick={() => bumpAmount(val)}
                >
                  +{val >= 1000 ? `${val / 1000}k` : val}
                </button>
              ))}
            </div>
          </div>

          {(txType === 'expense' || txType === 'income') && (
            <div className="field">
              <div className="row-between">
                <span className="field-label">{d.categoryLabel}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenCategories}>
                  {d.manageCategories}
                </button>
              </div>
              <div className="chip-row">
                {catList.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className="chip"
                    aria-pressed={categoryId === cat.id}
                    onClick={() => setCategoryId(cat.id)}
                  >
                    <CatIcon name={cat.icon} size={14} />
                    <span>{catDisplayName(cat, lang)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={txType === 'transfer' ? 'form-grid-2' : 'field'}>
            <div className="field">
              <label htmlFor="tx-wallet">{txType === 'transfer' ? d.fromAccount : d.accountLabel}</label>
              <select
                id="tx-wallet"
                className="select"
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                required
              >
                {walletOptions.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}{w.archived ? ` (${d.archived})` : ''}
                  </option>
                ))}
              </select>
            </div>
            {txType === 'transfer' && (
              <div className="field">
                <label htmlFor="tx-to-wallet">{d.toAccount}</label>
                <select
                  id="tx-to-wallet"
                  className="select"
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  required
                >
                  <option value="">...</option>
                  {walletOptions.filter((w) => w.id !== walletId).map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}{w.archived ? ` (${d.archived})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="tx-title">{d.titleLabel}</label>
            <input
              id="tx-title"
              type="text"
              className="input"
              maxLength={120}
              placeholder={txType === 'transfer' ? d.transferPlaceholder : d.titlePlaceholder}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <details className="more-details" open={hasExtraOpen}>
            <summary>{d.moreDetails}</summary>
            <div className="stack-sm">
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="tx-date">{d.dateLabel}</label>
                  <input
                    id="tx-date"
                    type="date"
                    className="input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="tx-fee">{d.feeLabel}</label>
                  <input
                    id="tx-fee"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    className="input"
                    placeholder="0"
                    value={fee}
                    onChange={(e) => setFee(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="tx-notes">{d.notesLabel}</label>
                <textarea
                  id="tx-notes"
                  className="textarea"
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="tx-receipt-url">{d.receiptLabel}</label>
                <input
                  id="tx-receipt-url"
                  type="url"
                  className="input"
                  placeholder={d.receiptUrlPlaceholder}
                  value={receiptUrl}
                  onChange={(e) => setReceiptUrl(e.target.value)}
                />
                <div className="row-wrap">
                  <label className="btn btn-sm" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
                    <UiIcon name="upload" size={14} />
                    <span>{uploading ? d.uploadingReceipt : d.uploadReceipt}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      disabled={uploading}
                      onChange={handleFileChange}
                    />
                  </label>
                  {receiptUrl && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setReceiptUrl('');
                        setReceiptName('');
                      }}
                    >
                      {d.removeReceipt}
                    </button>
                  )}
                  {receiptName && <span className="small muted">{receiptName}</span>}
                </div>
              </div>
            </div>
          </details>

          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>

        <div className="dialog-foot">
          <div>
            {editingTx && (
              <button type="button" className="btn btn-ghost text-expense" onClick={() => onDelete(editingTx)}>
                <UiIcon name="trash" size={15} />
                <span>{d.delete}</span>
              </button>
            )}
          </div>
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary" disabled={uploading}>{d.save}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function StartingBalancesDialog({
  open,
  onClose,
  ledger,
  lang,
  onSave
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  onSave: (updates: Record<string, number>, overallBudget: number) => void;
}) {
  const d = getDict(lang);
  const activeWallets = ledger.wallets.filter((w) => !w.archived);
  const [values, setValues] = useState<Record<string, string>>({});
  const [budget, setBudget] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const init: Record<string, string> = {};
    for (const w of activeWallets) init[w.id] = String(w.openingBalance || 0);
    setValues(init);
    setBudget(ledger.settings.overallMonthlyBudget > 0 ? String(ledger.settings.overallMonthlyBudget) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    const out: Record<string, number> = {};
    for (const w of activeWallets) {
      const n = Math.round(Number(values[w.id] || 0));
      if (!Number.isFinite(n) || Math.abs(n) > MAX_OPENING_BAL) {
        setError(d.errAmountMax);
        return;
      }
      out[w.id] = n;
    }
    const b = Math.round(Number(budget || 0));
    if (!Number.isFinite(b) || b < 0 || b > MAX_AMOUNT) {
      setError(d.errAmountMax);
      return;
    }
    onSave(out, b);
  };

  return (
    <Modal open={open} onClose={onClose} title={d.startBalancesTitle} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          <p className="muted small" style={{ margin: 0 }}>{d.startBalancesDesc}</p>
          {activeWallets.map((w) => (
            <div key={w.id} className="field">
              <label htmlFor={`sb-${w.id}`}>{w.name} ({d.walletTypes[w.type]})</label>
              <input
                id={`sb-${w.id}`}
                type="number"
                inputMode="numeric"
                step="1"
                className="input tabular"
                value={values[w.id] ?? '0'}
                onChange={(e) => setValues((prev) => ({ ...prev, [w.id]: e.target.value }))}
              />
            </div>
          ))}
          <div className="field">
            <label htmlFor="sb-budget">{d.overallBudget} (FCFA)</label>
            <input
              id="sb-budget"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              className="input tabular"
              placeholder="0"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div />
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.save}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function WalletDialog({
  open,
  onClose,
  lang,
  editing,
  onSave
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  editing: Wallet | null;
  onSave: (wallet: Wallet, isEdit: boolean) => void;
}) {
  const d = getDict(lang);
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('cash');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [accountHint, setAccountHint] = useState('');
  const [color, setColor] = useState<string>(ACCOUNT_PALETTE[0]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setName(editing.name);
      setType(editing.type);
      setOpeningBalance(String(editing.openingBalance || 0));
      setAccountHint(editing.accountHint || '');
      setColor(editing.color || ACCOUNT_PALETTE[0]);
    } else {
      setName('');
      setType('momo');
      setOpeningBalance('0');
      setAccountHint('');
      setColor(ACCOUNT_PALETTE[0]);
    }
  }, [open, editing]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    if (!cleanName) {
      setError(d.errNameRequired);
      return;
    }
    const bal = Math.round(Number(openingBalance || 0));
    if (!Number.isFinite(bal) || Math.abs(bal) > MAX_OPENING_BAL) {
      setError(d.errAmountMax);
      return;
    }
    const now = Date.now();
    onSave(
      {
        id: editing ? editing.id : uid('w'),
        name: cleanName.slice(0, 60),
        type,
        openingBalance: bal,
        color,
        accountHint: accountHint.trim().slice(0, 40),
        archived: editing ? editing.archived : false,
        createdAt: editing ? editing.createdAt : now,
        updatedAt: now
      },
      Boolean(editing)
    );
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? `${d.edit}: ${editing.name}` : d.addAccount} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          <div className="field">
            <label htmlFor="w-name">{d.accountName}</label>
            <input id="w-name" type="text" className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="w-type">{d.accountType}</label>
              <select id="w-type" className="select" value={type} onChange={(e) => setType(e.target.value as WalletType)}>
                {(['cash', 'bank', 'momo', 'om', 'savings', 'card', 'other'] as const).map((t) => (
                  <option key={t} value={t}>{d.walletTypes[t]}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="w-bal">{d.openingBalance}</label>
              <input id="w-bal" type="number" inputMode="numeric" step="1" className="input tabular" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="w-hint">{d.accountHint}</label>
            <input id="w-hint" type="text" className="input" maxLength={40} value={accountHint} onChange={(e) => setAccountHint(e.target.value)} />
          </div>
          <div className="field">
            <span className="field-label">{d.colorLabel}</span>
            <div className="swatch-row">
              {ACCOUNT_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="swatch"
                  style={{ background: c }}
                  aria-pressed={color === c}
                  aria-label={c}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div />
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.save}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function BudgetDialog({
  open,
  onClose,
  ledger,
  lang,
  month,
  mode,
  editing,
  onSaveOverall,
  onSaveCategory,
  onDeleteCategoryBudget
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  month: string;
  mode: 'overall' | 'category';
  editing: Budget | null;
  onSaveOverall: (limit: number) => void;
  onSaveCategory: (b: Budget) => void;
  onDeleteCategoryBudget: (id: string) => void;
}) {
  const d = getDict(lang);
  const expCats = ledger.categories.filter((c) => c.type === 'expense');
  const [categoryId, setCategoryId] = useState(expCats[0]?.id || '');
  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (mode === 'overall') {
      setLimit(String(ledger.settings.overallMonthlyBudget || 0));
    } else if (editing) {
      setCategoryId(editing.categoryId);
      setLimit(String(editing.limit));
    } else {
      const used = new Set(ledger.budgets.filter((b) => b.month === month).map((b) => b.categoryId));
      const free = expCats.find((c) => !used.has(c.id)) || expCats[0];
      setCategoryId(free?.id || '');
      setLimit('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, editing?.id, month]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    const n = Math.round(Number(limit));
    if (!Number.isFinite(n) || n < 0 || n > MAX_AMOUNT) {
      setError(d.errAmountMax);
      return;
    }
    if (mode === 'overall') {
      onSaveOverall(n);
      return;
    }
    if (!categoryId) return;
    const existing = editing || ledger.budgets.find((b) => b.month === month && b.categoryId === categoryId);
    onSaveCategory({
      id: existing ? existing.id : uid('bud'),
      month,
      categoryId,
      limit: n,
      updatedAt: Date.now()
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={mode === 'overall' ? d.overallBudget : (editing ? d.editBudget : d.addBudget)} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          {mode === 'category' && (
            <div className="field">
              <label htmlFor="bud-cat">{d.categoryLabel}</label>
              <select
                id="bud-cat"
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={Boolean(editing)}
              >
                {expCats.map((c) => (
                  <option key={c.id} value={c.id}>{catDisplayName(c, lang)}</option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="bud-limit">{d.amountLabel}</label>
            <input
              id="bud-limit"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              className="input tabular"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              autoFocus
              required
            />
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div>
            {mode === 'category' && editing && (
              <button type="button" className="btn btn-ghost text-expense" onClick={() => onDeleteCategoryBudget(editing.id)}>
                {d.delete}
              </button>
            )}
          </div>
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.save}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function CategoriesDialog({
  open,
  onClose,
  ledger,
  lang,
  onSaveCategory,
  onDeleteCategory
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  onSaveCategory: (cat: Category, isEdit: boolean) => void;
  onDeleteCategory: (id: string) => void;
}) {
  const d = getDict(lang);
  const [editing, setEditing] = useState<Category | null>(null);
  const [nameFr, setNameFr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [type, setType] = useState<CategoryType>('expense');
  const [icon, setIcon] = useState<string>('tag');
  const [color, setColor] = useState<string>(ACCOUNT_PALETTE[0]);

  const startNew = () => {
    setEditing(null);
    setNameFr('');
    setNameEn('');
    setType('expense');
    setIcon('tag');
    setColor(ACCOUNT_PALETTE[0]);
  };

  useEffect(() => {
    if (open) startNew();
  }, [open]);

  const loadEdit = (c: Category) => {
    setEditing(c);
    setNameFr(c.nameFr);
    setNameEn(c.nameEn);
    setType(c.type);
    setIcon(c.icon);
    setColor(c.color);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fr = nameFr.trim() || nameEn.trim();
    const en = nameEn.trim() || fr;
    if (!fr) return;
    onSaveCategory(
      {
        id: editing ? editing.id : uid('cat'),
        nameFr: fr.slice(0, 50),
        nameEn: en.slice(0, 50),
        type,
        icon,
        color,
        isDefault: editing?.isDefault || false,
        updatedAt: Date.now()
      },
      Boolean(editing)
    );
    startNew();
  };

  return (
    <Modal open={open} onClose={onClose} title={d.manageCategories} closeLabel={d.close} wide>
      <div className="dialog-body">
        <form onSubmit={handleSubmit} className="stack-sm card card-pad">
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="cat-fr">{d.nameFr}</label>
              <input id="cat-fr" type="text" className="input" maxLength={50} value={nameFr} onChange={(e) => setNameFr(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="cat-en">{d.nameEn}</label>
              <input id="cat-en" type="text" className="input" maxLength={50} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="cat-type">{d.typeLabel}</label>
              <select id="cat-type" className="select" value={type} onChange={(e) => setType(e.target.value as CategoryType)}>
                <option value="expense">{d.expense}</option>
                <option value="income">{d.income}</option>
              </select>
            </div>
            <div className="field">
              <span className="field-label">{d.colorLabel}</span>
              <div className="swatch-row">
                {ACCOUNT_PALETTE.map((c) => (
                  <button key={c} type="button" className="swatch" style={{ background: c }} aria-pressed={color === c} aria-label={c} onClick={() => setColor(c)} />
                ))}
              </div>
            </div>
          </div>
          <div className="field">
            <span className="field-label">{d.iconLabel}</span>
            <div className="icon-grid">
              {CAT_ICON_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className="icon-pick"
                  aria-pressed={icon === key}
                  aria-label={key}
                  onClick={() => setIcon(key)}
                >
                  <CatIcon name={key} size={16} />
                </button>
              ))}
            </div>
          </div>
          <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
            {editing && <button type="button" className="btn btn-sm" onClick={startNew}>{d.cancel}</button>}
            <button type="submit" className="btn btn-primary btn-sm">{editing ? d.save : d.addBtn}</button>
          </div>
        </form>

        <div className="card list">
          {ledger.categories.map((c) => (
            <div key={c.id} className="list-row">
              <div className="row-left">
                <span className="cat-box" style={{ color: c.color }}>
                  <CatIcon name={c.icon} size={16} />
                </span>
                <div className="row-text">
                  <div className="row-title">{catDisplayName(c, lang)}</div>
                  <div className="row-sub">{c.type === 'income' ? d.income : d.expense}</div>
                </div>
              </div>
              <div className="row-wrap">
                <button type="button" className="btn-icon" aria-label={d.edit} onClick={() => loadEdit(c)}>
                  <UiIcon name="edit" size={15} />
                </button>
                {!c.isDefault && (
                  <button type="button" className="btn-icon text-expense" aria-label={d.delete} onClick={() => onDeleteCategory(c.id)}>
                    <UiIcon name="trash" size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="dialog-foot">
        <div />
        <button type="button" className="btn" onClick={onClose}>{d.close}</button>
      </div>
    </Modal>
  );
}

export function RecurringDialog({
  open,
  onClose,
  ledger,
  lang,
  editing,
  onSave
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  editing: RecurringBill | null;
  onSave: (bill: RecurringBill, isEdit: boolean) => void;
}) {
  const d = getDict(lang);
  const activeWallets = ledger.wallets.filter((w) => !w.archived);
  const expCats = ledger.categories.filter((c) => c.type === 'expense');

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState('');
  const [walletId, setWalletId] = useState(activeWallets[0]?.id || '');
  const [categoryId, setCategoryId] = useState(expCats[0]?.id || '');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [nextDueDate, setNextDueDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setTitle(editing.title);
      setAmount(String(editing.amount));
      setFee(editing.estimatedFee > 0 ? String(editing.estimatedFee) : '');
      setWalletId(editing.walletId);
      setCategoryId(editing.categoryId);
      setFrequency(editing.frequency);
      setNextDueDate(editing.nextDueDate);
      setNotes(editing.notes || '');
    } else {
      setTitle('');
      setAmount('');
      setFee('');
      setWalletId(activeWallets[0]?.id || '');
      setCategoryId(expCats[0]?.id || '');
      setFrequency('monthly');
      setNextDueDate(todayISO());
      setNotes('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amt = Math.round(Number(amount));
    const f = Math.round(Number(fee) || 0);
    if (!title.trim()) { setError(d.errNameRequired); return; }
    if (!Number.isFinite(amt) || amt <= 0) { setError(d.errAmount); return; }
    if (amt > MAX_AMOUNT || f < 0 || f > MAX_FEE) { setError(d.errAmountMax); return; }
    if (!isValidDateISO(nextDueDate)) { setError(d.errDate); return; }
    onSave(
      {
        id: editing ? editing.id : uid('rec'),
        title: title.trim().slice(0, 100),
        amount: amt,
        estimatedFee: f,
        walletId,
        categoryId,
        frequency,
        nextDueDate,
        lastPaidDate: editing?.lastPaidDate || null,
        active: editing ? editing.active : true,
        notes: notes.trim().slice(0, 500),
        updatedAt: Date.now()
      },
      Boolean(editing)
    );
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? d.edit : d.addBill} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          <div className="field">
            <label htmlFor="rec-title">{d.titleLabel}</label>
            <input id="rec-title" type="text" className="input" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="rec-amt">{d.amountLabel}</label>
              <input id="rec-amt" type="number" inputMode="numeric" min="1" step="1" className="input tabular" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="rec-fee">{d.feeLabel}</label>
              <input id="rec-fee" type="number" inputMode="numeric" min="0" step="1" className="input tabular" value={fee} onChange={(e) => setFee(e.target.value)} />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="rec-wallet">{d.accountLabel}</label>
              <select id="rec-wallet" className="select" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rec-cat">{d.categoryLabel}</label>
              <select id="rec-cat" className="select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {expCats.map((c) => <option key={c.id} value={c.id}>{catDisplayName(c, lang)}</option>)}
              </select>
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="rec-freq">{d.frequency}</label>
              <select id="rec-freq" className="select" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
                {(['weekly', 'monthly', 'quarterly', 'yearly'] as const).map((fq) => (
                  <option key={fq} value={fq}>{d.freq[fq]}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rec-due">{d.dueDateLabel}</label>
              <input id="rec-due" type="date" className="input" value={nextDueDate} onChange={(e) => setNextDueDate(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="rec-notes">{d.notesLabel}</label>
            <textarea id="rec-notes" className="textarea" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div />
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.save}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function PayRecurringDialog({
  open,
  onClose,
  ledger,
  lang,
  bill,
  onConfirm
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  bill: RecurringBill | null;
  onConfirm: (bill: RecurringBill, amount: number, fee: number, walletId: string, date: string) => void;
}) {
  const d = getDict(lang);
  const activeWallets = ledger.wallets.filter((w) => !w.archived);
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState('');
  const [walletId, setWalletId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !bill) return;
    setAmount(String(bill.amount));
    setFee(bill.estimatedFee > 0 ? String(bill.estimatedFee) : '');
    setWalletId(bill.walletId || activeWallets[0]?.id || '');
    setDate(todayISO());
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bill?.id]);

  if (!bill) return null;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amt = Math.round(Number(amount));
    const f = Math.round(Number(fee) || 0);
    if (!Number.isFinite(amt) || amt <= 0) { setError(d.errAmount); return; }
    if (amt > MAX_AMOUNT || f < 0 || f > MAX_FEE) { setError(d.errAmountMax); return; }
    if (!isValidDateISO(date)) { setError(d.errDate); return; }
    onConfirm(bill, amt, f, walletId, date);
  };

  return (
    <Modal open={open} onClose={onClose} title={`${d.markPaid}: ${bill.title}`} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="pay-amt">{d.amountLabel}</label>
              <input id="pay-amt" type="number" inputMode="numeric" min="1" step="1" className="input tabular" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="pay-fee">{d.feeLabel}</label>
              <input id="pay-fee" type="number" inputMode="numeric" min="0" step="1" className="input tabular" value={fee} onChange={(e) => setFee(e.target.value)} />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="pay-wallet">{d.accountLabel}</label>
              <select id="pay-wallet" className="select" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pay-date">{d.dateLabel}</label>
              <input id="pay-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div />
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.confirm}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function GoalDialog({
  open,
  onClose,
  ledger,
  lang,
  editing,
  onSave
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  editing: SavingsGoal | null;
  onSave: (goal: SavingsGoal, isEdit: boolean) => void;
}) {
  const d = getDict(lang);
  const activeWallets = ledger.wallets.filter((w) => !w.archived);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [walletId, setWalletId] = useState('');
  const [color, setColor] = useState<string>(ACCOUNT_PALETTE[0]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setName(editing.name);
      setTargetAmount(String(editing.targetAmount));
      setSavedAmount(String(editing.savedAmount));
      setTargetDate(editing.targetDate || '');
      setWalletId(editing.walletId || '');
      setColor(editing.color || ACCOUNT_PALETTE[0]);
      setNotes(editing.notes || '');
    } else {
      setName('');
      setTargetAmount('');
      setSavedAmount('0');
      setTargetDate('');
      setWalletId('');
      setColor(ACCOUNT_PALETTE[0]);
      setNotes('');
    }
  }, [open, editing]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const tgt = Math.round(Number(targetAmount));
    const sv = Math.round(Number(savedAmount) || 0);
    if (!name.trim()) { setError(d.errNameRequired); return; }
    if (!Number.isFinite(tgt) || tgt <= 0 || sv < 0 || tgt > MAX_AMOUNT || sv > MAX_AMOUNT) { setError(d.errAmount); return; }
    onSave(
      {
        id: editing ? editing.id : uid('goal'),
        name: name.trim().slice(0, 80),
        targetAmount: tgt,
        savedAmount: sv,
        targetDate: targetDate && isValidDateISO(targetDate) ? targetDate : '',
        walletId: walletId || null,
        color,
        icon: editing?.icon || 'target',
        notes: notes.trim().slice(0, 500),
        updatedAt: Date.now()
      },
      Boolean(editing)
    );
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? d.edit : d.addGoal} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          <div className="field">
            <label htmlFor="goal-name">{d.titleLabel}</label>
            <input id="goal-name" type="text" className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="goal-target">{d.target} (FCFA)</label>
              <input id="goal-target" type="number" inputMode="numeric" min="1" step="1" className="input tabular" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="goal-saved">{d.planGoals} (FCFA)</label>
              <input id="goal-saved" type="number" inputMode="numeric" min="0" step="1" className="input tabular" value={savedAmount} onChange={(e) => setSavedAmount(e.target.value)} />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="goal-date">{d.dueDateLabel}</label>
              <input id="goal-date" type="date" className="input" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="goal-wallet">{d.accountLabel}</label>
              <select id="goal-wallet" className="select" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                <option value="">{d.earmarkSame}</option>
                {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <span className="field-label">{d.colorLabel}</span>
            <div className="swatch-row">
              {ACCOUNT_PALETTE.map((c) => (
                <button key={c} type="button" className="swatch" style={{ background: c }} aria-pressed={color === c} aria-label={c} onClick={() => setColor(c)} />
              ))}
            </div>
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div />
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.save}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function ContributeDialog({
  open,
  onClose,
  ledger,
  lang,
  goal,
  onContribute
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  goal: SavingsGoal | null;
  onContribute: (goal: SavingsGoal, amount: number, fromWalletId: string, toWalletId: string | null, date: string) => void;
}) {
  const d = getDict(lang);
  const activeWallets = ledger.wallets.filter((w) => !w.archived);
  const [amount, setAmount] = useState('');
  const [fromWalletId, setFromWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !goal) return;
    setAmount('');
    setFromWalletId(activeWallets[0]?.id || '');
    setToWalletId(goal.walletId || '');
    setDate(todayISO());
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal?.id]);

  if (!goal) return null;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amt = Math.round(Number(amount));
    if (!Number.isFinite(amt) || amt <= 0) { setError(d.errAmount); return; }
    if (amt > MAX_AMOUNT) { setError(d.errAmountMax); return; }
    if (!isValidDateISO(date)) { setError(d.errDate); return; }
    onContribute(goal, amt, fromWalletId, toWalletId && toWalletId !== fromWalletId ? toWalletId : null, date);
  };

  return (
    <Modal open={open} onClose={onClose} title={`${d.contribute}: ${goal.name}`} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          <div className="field">
            <label htmlFor="cg-amt">{d.amountLabel}</label>
            <input id="cg-amt" type="number" inputMode="numeric" min="1" step="1" className="input tabular" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus required />
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="cg-from">{d.fromAccount}</label>
              <select id="cg-from" className="select" value={fromWalletId} onChange={(e) => setFromWalletId(e.target.value)}>
                {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="cg-to">{d.toAccount}</label>
              <select id="cg-to" className="select" value={toWalletId} onChange={(e) => setToWalletId(e.target.value)}>
                <option value="">{d.earmarkSame}</option>
                {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="cg-date">{d.dateLabel}</label>
            <input id="cg-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div />
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.confirm}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function DebtDialog({
  open,
  onClose,
  ledger,
  lang,
  editing,
  onSave
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  editing: DebtRecord | null;
  onSave: (debt: DebtRecord, logInitial: boolean, isEdit: boolean) => void;
}) {
  const d = getDict(lang);
  const activeWallets = ledger.wallets.filter((w) => !w.archived);
  const [kind, setKind] = useState<DebtKind>('lent');
  const [person, setPerson] = useState('');
  const [contact, setContact] = useState('');
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState(activeWallets[0]?.id || '');
  const [date, setDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [logInitial, setLogInitial] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setKind(editing.kind);
      setPerson(editing.person);
      setContact(editing.contact || '');
      setAmount(String(editing.amount));
      setWalletId(editing.walletId);
      setDate(editing.date);
      setDueDate(editing.dueDate || '');
      setNotes(editing.notes || '');
      setLogInitial(editing.initialLogged);
    } else {
      setKind('lent');
      setPerson('');
      setContact('');
      setAmount('');
      setWalletId(activeWallets[0]?.id || '');
      setDate(todayISO());
      setDueDate('');
      setNotes('');
      setLogInitial(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amt = Math.round(Number(amount));
    if (!person.trim()) { setError(d.errNameRequired); return; }
    if (!Number.isFinite(amt) || amt <= 0) { setError(d.errAmount); return; }
    if (amt > MAX_AMOUNT) { setError(d.errAmountMax); return; }
    if (!isValidDateISO(date)) { setError(d.errDate); return; }
    onSave(
      {
        id: editing ? editing.id : uid('debt'),
        kind,
        person: person.trim().slice(0, 80),
        contact: contact.trim().slice(0, 60),
        amount: amt,
        paidAmount: editing?.paidAmount || 0,
        walletId,
        date,
        dueDate: dueDate && isValidDateISO(dueDate) ? dueDate : '',
        notes: notes.trim().slice(0, 500),
        status: editing?.status || 'active',
        initialLogged: editing ? editing.initialLogged : logInitial,
        updatedAt: Date.now()
      },
      editing ? false : logInitial,
      Boolean(editing)
    );
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? d.edit : d.addDebt} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          <div className="seg seg-block" role="tablist">
            <button type="button" role="tab" aria-selected={kind === 'lent'} className="seg-btn" onClick={() => setKind('lent')}>
              {d.moneyLent}
            </button>
            <button type="button" role="tab" aria-selected={kind === 'borrowed'} className="seg-btn" onClick={() => setKind('borrowed')}>
              {d.moneyBorrowed}
            </button>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="debt-person">{d.personLabel}</label>
              <input id="debt-person" type="text" className="input" maxLength={80} value={person} onChange={(e) => setPerson(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="debt-contact">{d.contactLabel}</label>
              <input id="debt-contact" type="text" className="input" maxLength={60} value={contact} onChange={(e) => setContact(e.target.value)} />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="debt-amt">{d.amountLabel}</label>
              <input id="debt-amt" type="number" inputMode="numeric" min="1" step="1" className="input tabular" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="debt-wallet">{d.accountLabel}</label>
              <select id="debt-wallet" className="select" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="debt-date">{d.dateLabel}</label>
              <input id="debt-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="debt-due">{d.dueDateLabel}</label>
              <input id="debt-due" type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          {!editing && (
            <label className="row-wrap small" style={{ cursor: 'pointer' }}>
              <input type="checkbox" checked={logInitial} onChange={(e) => setLogInitial(e.target.checked)} />
              <span>{d.logInitialDebt}</span>
            </label>
          )}
          <div className="field">
            <label htmlFor="debt-notes">{d.notesLabel}</label>
            <textarea id="debt-notes" className="textarea" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div />
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.save}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function RepayDialog({
  open,
  onClose,
  ledger,
  lang,
  debt,
  onRepay
}: {
  open: boolean;
  onClose: () => void;
  ledger: Ledger;
  lang: Lang;
  debt: DebtRecord | null;
  onRepay: (debt: DebtRecord, amount: number, walletId: string, date: string) => void;
}) {
  const d = getDict(lang);
  const activeWallets = ledger.wallets.filter((w) => !w.archived);
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !debt) return;
    const st = debtStats(ledger, debt);
    setAmount(st.remaining > 0 ? String(st.remaining) : '');
    setWalletId(debt.walletId || activeWallets[0]?.id || '');
    setDate(todayISO());
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, debt?.id]);

  if (!debt) return null;
  const st = debtStats(ledger, debt);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amt = Math.round(Number(amount));
    if (!Number.isFinite(amt) || amt <= 0) { setError(d.errAmount); return; }
    if (amt > st.remaining) { setError(d.errOverpay); return; }
    if (!isValidDateISO(date)) { setError(d.errDate); return; }
    onRepay(debt, amt, walletId, date);
  };

  return (
    <Modal open={open} onClose={onClose} title={`${d.recordRepayment}: ${debt.person}`} closeLabel={d.close}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
        <div className="dialog-body">
          <div className="small muted">
            {d.remaining}: <strong className="tabular">{formatXAF(st.remaining)}</strong>
          </div>
          <div className="field">
            <label htmlFor="rep-amt">{d.amountLabel}</label>
            <input id="rep-amt" type="number" inputMode="numeric" min="1" max={st.remaining} step="1" className="input tabular" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus required />
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="rep-wallet">{d.accountLabel}</label>
              <select id="rep-wallet" className="select" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rep-date">{d.dateLabel}</label>
              <input id="rep-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          </div>
          <div className="stack-sm">
            <div className="small" style={{ fontWeight: 600 }}>{d.repaymentHistory}</div>
            {st.repayments.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>{d.noRepayments}</p>
            ) : (
              st.repayments.map((r) => (
                <div key={r.id} className="row-between small">
                  <span>{r.date}</span>
                  <span className="tabular">{formatXAF(r.amount)}</span>
                </div>
              ))
            )}
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
        </div>
        <div className="dialog-foot">
          <div />
          <div className="row-wrap">
            <button type="button" className="btn" onClick={onClose}>{d.cancel}</button>
            <button type="submit" className="btn btn-primary">{d.confirm}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function ReceiptLightboxDialog({
  url,
  name,
  onClose,
  closeLabel,
  title
}: {
  url: string | null;
  name: string;
  onClose: () => void;
  closeLabel: string;
  title: string;
}) {
  return (
    <Modal open={Boolean(url)} onClose={onClose} title={name || title} closeLabel={closeLabel} wide>
      <div className="dialog-body">
        {url && <img src={url} alt={name || title} className="receipt-preview" />}
      </div>
      <div className="dialog-foot">
        <div>
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
              {title}
            </a>
          )}
        </div>
        <button type="button" className="btn" onClick={onClose}>{closeLabel}</button>
      </div>
    </Modal>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onClose
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} closeLabel={cancelLabel}>
      <div className="dialog-body">
        <p style={{ margin: 0 }}>{message}</p>
      </div>
      <div className="dialog-foot">
        <div />
        <div className="row-wrap">
          <button type="button" className="btn" onClick={onClose}>{cancelLabel}</button>
          <button type="button" className={danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
