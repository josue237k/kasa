'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDict } from '@/lib/i18n';
import { KasaMark, UiIcon } from '@/lib/icons';
import { DEFAULT_TITLE, DEFAULT_TITLE_EN } from '@/lib/seo';
import type { Lang } from '@/lib/types';

type AuthMode = 'signup' | 'signin';

export default function AuthScreen() {
  const [lang, setLang] = useState<Lang>('fr');
  const [mode, setMode] = useState<AuthMode>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const d = getDict(lang);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('kasa_lang');
      if (saved === 'en' || saved === 'fr') setLang(saved);
    } catch {
      // Ignore storage access issues.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'en' ? DEFAULT_TITLE_EN : DEFAULT_TITLE;
  }, [lang]);

  const toggleLang = () => {
    const next: Lang = lang === 'fr' ? 'en' : 'fr';
    setLang(next);
    setError('');
    try {
      window.localStorage.setItem('kasa_lang', next);
    } catch {
      // Ignore storage access issues.
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
  };

  const mapAuthError = (code: string | undefined): string => {
    switch (code) {
      case 'EMAIL_EXISTS': return d.errEmailExists;
      case 'INVALID_CREDENTIALS': return d.errInvalidCreds;
      case 'INVALID_EMAIL': return d.errEmailFormat;
      case 'WEAK_PASSWORD': return d.errPasswordLen;
      case 'INVALID_NAME': return d.errNameRequired;
      default: return d.errGeneric;
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (mode === 'signup' && !name.trim()) {
      setError(d.errNameRequired);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(d.errEmailFormat);
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError(d.errPasswordLen);
      return;
    }
    if (!password) {
      setError(d.errInvalidCreds);
      return;
    }

    setBusy(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/register' : '/api/auth/login';
      const payload = mode === 'signup'
        ? { name: name.trim(), email: cleanEmail, password, lang }
        : { email: cleanEmail, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({} as { error?: string }));
      if (!res.ok) {
        setError(mapAuthError(data.error));
        setBusy(false);
        return;
      }
      window.location.assign('/');
    } catch {
      setError(d.errGeneric);
      setBusy(false);
    }
  };

  const year = new Date().getFullYear();

  return (
    <div className="auth-page">
      <header className="auth-header">
        <div className="auth-header-inner">
          <Link href="/" className="brand-link">
            <KasaMark size={28} />
            <span>Kasa</span>
          </Link>
          <button
            type="button"
            className="lang-btn"
            onClick={toggleLang}
            aria-label={lang === 'fr' ? 'Switch to English' : 'Passer en français'}
          >
            {lang === 'fr' ? 'FR / EN' : 'EN / FR'}
          </button>
        </div>
      </header>

      <main className="auth-main">
        <section className="auth-copy" aria-label="Kasa">
          <h1>{d.authHeadline}</h1>
          <p>{d.authSub}</p>
          <ul className="auth-facts">
            <li>
              <span className="fact-icon"><UiIcon name="check" size={16} /></span>
              <span>{d.authPoint1}</span>
            </li>
            <li>
              <span className="fact-icon"><UiIcon name="check" size={16} /></span>
              <span>{d.authPoint2}</span>
            </li>
            <li>
              <span className="fact-icon"><UiIcon name="check" size={16} /></span>
              <span>{d.authPoint3}</span>
            </li>
          </ul>
        </section>

        <section className="card auth-card" aria-label={mode === 'signup' ? d.tabSignUp : d.tabSignIn}>
          <div className="seg seg-block" role="tablist" aria-label={d.tabSignUp}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className="seg-btn"
              onClick={() => switchMode('signup')}
            >
              {d.tabSignUp}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className="seg-btn"
              onClick={() => switchMode('signin')}
            >
              {d.tabSignIn}
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {mode === 'signup' && (
              <div className="field">
                <label htmlFor="auth-name">{d.nameLabel}</label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  className="input"
                  autoComplete="name"
                  enterKeyHint="next"
                  placeholder={d.namePlaceholder}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">{d.emailLabel}</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                className="input"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                placeholder={d.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">{d.passwordLabel}</label>
              <div className="pw-wrap">
                <input
                  id="auth-password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  className="input"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  enterKeyHint="done"
                  minLength={mode === 'signup' ? 8 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="pw-toggle"
                  aria-pressed={showPw}
                  aria-label={showPw ? d.hidePassword : d.showPassword}
                  onClick={() => setShowPw((s) => !s)}
                >
                  <UiIcon name={showPw ? 'eyeOff' : 'eye'} size={14} />
                  <span>{showPw ? d.hidePassword : d.showPassword}</span>
                </button>
              </div>
              {mode === 'signup' && <span className="field-hint">{d.passwordHint}</span>}
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? d.authLoading : mode === 'signup' ? d.submitSignUp : d.submitSignIn}
            </button>
          </form>
        </section>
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
    </div>
  );
}
