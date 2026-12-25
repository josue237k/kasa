'use client';

import React, { useState } from 'react';
import { formatXAF, walletBalance } from '@/lib/accounting';
import { getDict } from '@/lib/i18n';
import { UiIcon } from '@/lib/icons';
import type { Lang, Ledger, PublicUser, ThemePref, Wallet } from '@/lib/types';

export default function SettingsView({
  user,
  ledger,
  lang,
  theme,
  onThemeChange,
  onLangChange,
  onToggleIncludeFees,
  onProfileUpdated,
  onAddWallet,
  onEditWallet,
  onToggleArchiveWallet,
  onOpenCategories,
  onExportJson,
  onImportJson,
  onRequestReset,
  onLogout,
  onAccountDeleted,
  notify
}: {
  user: PublicUser;
  ledger: Ledger;
  lang: Lang;
  theme: ThemePref;
  onThemeChange: (pref: ThemePref) => void;
  onLangChange: (next: Lang) => void;
  onToggleIncludeFees: (val: boolean) => void;
  onProfileUpdated: (next: PublicUser) => void;
  onAddWallet: () => void;
  onEditWallet: (w: Wallet) => void;
  onToggleArchiveWallet: (w: Wallet) => void;
  onOpenCategories: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onRequestReset: () => void;
  onLogout: () => void;
  onAccountDeleted: () => void;
  notify: (msg: string, isError?: boolean) => void;
}) {
  const d = getDict(lang);
  const [nameInput, setNameInput] = useState(user.name);
  const [savingName, setSavingName] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [deletePw, setDeletePw] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');
  const [showDeletePw, setShowDeletePw] = useState(false);

  const visibleWallets = showArchived ? ledger.wallets : ledger.wallets.filter((w) => !w.archived);

  const handleSaveName = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      notify(d.errNameRequired, true);
      return;
    }
    setSavingName(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed })
      });
      const data = await res.json().catch(() => ({} as { user?: PublicUser; error?: string }));
      if (!res.ok || !data.user) {
        notify(d.errGeneric, true);
      } else {
        onProfileUpdated(data.user);
        notify(d.toastProfileUpdated);
      }
    } catch {
      notify(d.errGeneric, true);
    } finally {
      setSavingName(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setDeleteErr('');
    if (!deletePw) {
      setDeleteErr(d.errWrongPassword);
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePw })
      });
      const data = await res.json().catch(() => ({} as { error?: string }));
      if (!res.ok) {
        setDeleteErr(data.error === 'WRONG_PASSWORD' ? d.errWrongPassword : d.errGeneric);
        setDeleting(false);
        return;
      }
      onAccountDeleted();
    } catch {
      setDeleteErr(d.errGeneric);
      setDeleting(false);
    }
  };

  return (
    <div className="stack">
      <div className="page-head" style={{ marginBottom: 4 }}>
        <h1 className="page-title">{d.navSettings}</h1>
        <button type="button" className="btn btn-sm" onClick={onLogout}>
          <UiIcon name="logout" size={15} />
          <span>{d.logout}</span>
        </button>
      </div>

      {/* Profile */}
      <section className="card card-pad stack-sm">
        <h2 style={{ margin: 0, fontSize: 16 }}>{d.profileSection}</h2>
        <div className="small muted">{user.email}</div>
        <form onSubmit={handleSaveName} className="row-wrap" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: '1 1 220px' }}>
            <label htmlFor="settings-name">{d.displayName}</label>
            <input
              id="settings-name"
              type="text"
              className="input"
              maxLength={80}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={savingName}>
            {savingName ? d.saving : d.save}
          </button>
        </form>
      </section>

      {/* Preferences */}
      <section className="card card-pad stack">
        <h2 style={{ margin: 0, fontSize: 16 }}>{d.prefsSection}</h2>
        <div className="form-grid-2">
          <div className="field">
            <span className="field-label">{d.languageLabel}</span>
            <div className="seg seg-block" role="tablist" aria-label={d.languageLabel}>
              <button
                type="button"
                role="tab"
                aria-selected={lang === 'fr'}
                className="seg-btn"
                onClick={() => onLangChange('fr')}
              >
                Français
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={lang === 'en'}
                className="seg-btn"
                onClick={() => onLangChange('en')}
              >
                English
              </button>
            </div>
          </div>

          <div className="field">
            <span className="field-label">{d.themeLabel}</span>
            <div className="seg seg-block" role="tablist" aria-label={d.themeLabel}>
              {(['system', 'light', 'dark'] as const).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  role="tab"
                  aria-selected={theme === pref}
                  className="seg-btn"
                  onClick={() => onThemeChange(pref)}
                >
                  {pref === 'system' ? d.themeSystem : pref === 'light' ? d.themeLight : d.themeDark}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="row-wrap small" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={ledger.settings.includeFeesInExpenses}
            onChange={(e) => onToggleIncludeFees(e.target.checked)}
          />
          <span>{d.includeFeesLabel}</span>
        </label>
      </section>

      {/* Accounts & categories */}
      <section className="card">
        <div className="section-head" style={{ flexWrap: 'wrap' }}>
          <h2>{d.myAccounts}</h2>
          <div className="row-wrap">
            <button type="button" className="btn btn-sm" onClick={onOpenCategories}>
              {d.manageCategories}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onAddWallet}>
              <UiIcon name="plus" size={14} />
              <span>{d.addAccount}</span>
            </button>
          </div>
        </div>
        <div className="list">
          {visibleWallets.map((w) => (
            <div key={w.id} className="list-row">
              <div className="row-left">
                <span className="color-mark" style={{ background: w.color }} />
                <div className="row-text">
                  <div className="row-title">
                    {w.name} {w.archived && <span className="tag">{d.archived}</span>}
                  </div>
                  <div className="row-sub">
                    {d.walletTypes[w.type]}{w.accountHint ? ` · ${w.accountHint}` : ''}
                  </div>
                </div>
              </div>
              <div className="row-wrap">
                <span className="tabular small" style={{ fontWeight: 600 }}>
                  {formatXAF(walletBalance(ledger, w.id))}
                </span>
                <button type="button" className="btn btn-sm" onClick={() => onEditWallet(w)}>
                  {d.edit}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onToggleArchiveWallet(w)}>
                  {w.archived ? d.restore : d.archive}
                </button>
              </div>
            </div>
          ))}
        </div>
        {ledger.wallets.some((w) => w.archived) && (
          <div style={{ padding: '10px 18px', borderTop: '1px solid var(--border)' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowArchived((s) => !s)}
            >
              {d.showArchived} ({ledger.wallets.filter((w) => w.archived).length})
            </button>
          </div>
        )}
      </section>

      {/* Data portability */}
      <section className="card card-pad stack-sm">
        <h2 style={{ margin: 0, fontSize: 16 }}>{d.dataSection}</h2>
        <div className="row-wrap">
          <button type="button" className="btn btn-sm" onClick={onExportJson}>
            <UiIcon name="download" size={14} />
            <span>{d.exportJson}</span>
          </button>
          <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
            <UiIcon name="upload" size={14} />
            <span>{d.importJson}</span>
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) onImportJson(f);
              }}
            />
          </label>
          <button type="button" className="btn btn-sm text-expense" onClick={onRequestReset}>
            {d.resetData}
          </button>
        </div>
      </section>

      {/* Delete account */}
      <section className="card card-pad stack-sm">
        <h2 style={{ margin: 0, fontSize: 16, color: 'var(--expense)' }}>{d.dangerZone}</h2>
        <p className="small muted" style={{ margin: 0 }}>{d.dangerDesc}</p>
        <form onSubmit={handleDeleteAccount} className="stack-sm" style={{ maxWidth: 420 }}>
          <div className="field">
            <label htmlFor="delete-account-pw">{d.confirmPasswordLabel}</label>
            <div className="pw-wrap">
              <input
                id="delete-account-pw"
                type={showDeletePw ? 'text' : 'password'}
                className="input"
                autoComplete="current-password"
                value={deletePw}
                onChange={(e) => setDeletePw(e.target.value)}
                required
              />
              <button
                type="button"
                className="pw-toggle"
                aria-pressed={showDeletePw}
                aria-label={showDeletePw ? d.hidePassword : d.showPassword}
                onClick={() => setShowDeletePw((s) => !s)}
              >
                <UiIcon name={showDeletePw ? 'eyeOff' : 'eye'} size={14} />
                <span>{showDeletePw ? d.hidePassword : d.showPassword}</span>
              </button>
            </div>
          </div>
          {deleteErr && <div className="alert alert-error" role="alert">{deleteErr}</div>}
          <div>
            <button type="submit" className="btn btn-danger btn-sm" disabled={deleting}>
              {deleting ? d.authLoading : d.deleteAccountBtn}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
