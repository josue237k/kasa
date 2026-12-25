import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, it } from 'node:test';

import {
  advanceDueDate,
  buildCsv,
  categorySpentInMonth,
  csvCell,
  debtStats,
  formatXAF,
  monthMetrics,
  parseContactLink,
  totalNetBalance,
  walletBalance
} from '../src/lib/accounting';
import {
  COOKIE_NAME,
  hashPassword,
  signSession,
  verifyPassword,
  verifySession
} from '../src/lib/auth';
import { createEmptyLedger } from '../src/lib/defaults';
import { DICT } from '../src/lib/i18n';
import {
  deleteUserAndData,
  getLedger,
  getReceipt,
  getUserByEmail,
  putReceipt,
  resetMemoryStore,
  saveLedger,
  updateUser
} from '../src/lib/store';
import {
  isSafeReceiptFilename,
  isValidDateISO,
  isValidEmail,
  isValidPassword,
  normalizeEmail,
  safeReceiptUrl,
  sanitizeLedger
} from '../src/lib/validate';
import { POST as registerPOST } from '../src/app/api/auth/register/route';
import { POST as loginPOST } from '../src/app/api/auth/login/route';
import { POST as logoutPOST } from '../src/app/api/auth/logout/route';
import robots from '../src/app/robots';
import sitemap from '../src/app/sitemap';
import { buildFaqJsonLd, buildHomeJsonLd, DEFAULT_DESCRIPTION, DEFAULT_TITLE, FAQ_ITEMS, SITE_URL } from '../src/lib/seo';

const ROOT = path.resolve(import.meta.dirname, '..');

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (/\.(ts|tsx|css|md|json)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('Auth crypto and sessions', () => {
  it('hashes and verifies passwords with scrypt', () => {
    const h1 = hashPassword('StrongPass2026!');
    const h2 = hashPassword('StrongPass2026!');
    assert.notEqual(h1, h2);
    assert.equal(verifyPassword('StrongPass2026!', h1), true);
    assert.equal(verifyPassword('WrongPass2026!', h1), false);
    assert.equal(verifyPassword('StrongPass2026!', 'invalid$hash'), false);
  });

  it('signs, verifies, rejects tampered, and rejects expired session tokens', () => {
    const token = signSession({ uid: 'u_1', email: 'a@example.com', name: 'Alice' });
    const parsed = verifySession(token);
    assert.equal(parsed?.uid, 'u_1');
    assert.equal(parsed?.email, 'a@example.com');

    const tampered = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;
    assert.equal(verifySession(tampered), null);

    const expired = signSession({ uid: 'u_1', email: 'a@example.com', name: 'Alice' }, -1000);
    assert.equal(verifySession(expired), null);
  });
});

describe('Auth API handlers and private storage', () => {
  beforeEach(() => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.VERCEL;
    resetMemoryStore();
  });

  it('registers a clean 0 FCFA account, rejects duplicates, logs in, updates, and deletes', async () => {
    const regReq = new Request('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User',
        email: '  Test@Example.COM ',
        password: 'MySecretPassword9',
        lang: 'fr'
      })
    });
    const regRes = await registerPOST(regReq);
    assert.equal(regRes.status, 201);
    const setCookie = regRes.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes(`${COOKIE_NAME}=`));
    assert.ok(/httponly/i.test(setCookie));

    const regBody = await regRes.json();
    assert.equal(regBody.user.email, 'test@example.com');
    assert.equal(regBody.ledger.transactions.length, 0);
    assert.equal(regBody.ledger.budgets.length, 0);
    assert.equal(regBody.ledger.recurring.length, 0);
    assert.equal(regBody.ledger.goals.length, 0);
    assert.equal(regBody.ledger.debts.length, 0);
    assert.equal(totalNetBalance(regBody.ledger), 0);
    assert.equal(regBody.ledger.wallets.length, 4);
    for (const w of regBody.ledger.wallets) {
      assert.equal(w.openingBalance, 0);
    }

    // Duplicate email rejected
    const dupRes = await registerPOST(new Request('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Second',
        email: 'test@example.com',
        password: 'AnotherPassword9'
      })
    }));
    assert.equal(dupRes.status, 409);

    // Wrong password rejected
    const badLogin = await loginPOST(new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'WrongPassword1' })
    }));
    assert.equal(badLogin.status, 401);

    // Valid login succeeds
    const okLogin = await loginPOST(new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'MySecretPassword9' })
    }));
    assert.equal(okLogin.status, 200);
    const loginBody = await okLogin.json();
    assert.equal(loginBody.user.id, regBody.user.id);

    // Persist a ledger update and receipt, verify, then delete account cleanly
    const updatedLedger = {
      ...loginBody.ledger,
      wallets: loginBody.ledger.wallets.map((w: { id: string; openingBalance: number }) =>
        w.id === 'w_cash' ? { ...w, openingBalance: 25000 } : w
      )
    };
    const checked = sanitizeLedger(updatedLedger);
    assert.equal(checked.ok, true);
    if (checked.ok) await saveLedger(regBody.user.id, checked.ledger);

    const loaded = await getLedger(regBody.user.id);
    assert.ok(loaded);
    assert.equal(totalNetBalance(loaded), 25000);

    await putReceipt(regBody.user.id, 'abc123.png', Buffer.from([137, 80, 78, 71]), 'image/png');
    const rec = await getReceipt(regBody.user.id, 'abc123.png');
    assert.equal(rec?.statusCode, 200);

    const userRecord = await getUserByEmail('test@example.com');
    assert.ok(userRecord);
    await updateUser({ ...userRecord, name: 'Updated Name' });
    assert.equal((await getUserByEmail('test@example.com'))?.name, 'Updated Name');

    await deleteUserAndData(userRecord);
    assert.equal(await getUserByEmail('test@example.com'), null);
    assert.equal(await getLedger(regBody.user.id), null);
    assert.equal(await getReceipt(regBody.user.id, 'abc123.png'), null);

    const outRes = await logoutPOST();
    assert.equal(outRes.status, 200);
    assert.ok((outRes.headers.get('set-cookie') || '').includes('Max-Age=0'));
  });
});

describe('Validation and security guards', () => {
  it('validates emails, passwords, dates, receipt URLs, and receipt filenames', () => {
    assert.equal(normalizeEmail(' Foo@Bar.com '), 'foo@bar.com');
    assert.equal(isValidEmail('foo@bar.com'), true);
    assert.equal(isValidEmail('not-an-email'), false);
    assert.equal(isValidPassword('1234567'), false);
    assert.equal(isValidPassword('12345678'), true);
    assert.equal(isValidDateISO('2026-12-25'), true);
    assert.equal(isValidDateISO('2026-13-01'), false);

    assert.equal(safeReceiptUrl('/api/receipts/abcdef1234.jpg'), '/api/receipts/abcdef1234.jpg');
    assert.equal(safeReceiptUrl('https://example.com/receipt.png'), 'https://example.com/receipt.png');
    assert.equal(safeReceiptUrl('http://example.com/receipt.png'), '');
    assert.equal(safeReceiptUrl('javascript:alert(1)'), '');
    assert.equal(safeReceiptUrl('/api/receipts/../secret.jpg'), '');

    assert.equal(isSafeReceiptFilename('a1b2c3.webp'), true);
    assert.equal(isSafeReceiptFilename('../a1b2.jpg'), false);
    assert.equal(isSafeReceiptFilename('evil.svg'), false);
  });

  it('rejects malformed ledger payloads and strips unsafe receipt URLs', () => {
    assert.equal(sanitizeLedger(null).ok, false);
    const base = createEmptyLedger('fr');
    base.transactions.push({
      id: 'tx_1',
      type: 'expense',
      amount: 1000,
      fee: 0,
      walletId: 'w_cash',
      toWalletId: null,
      categoryId: 'cat_food',
      title: 'Test',
      date: '2026-12-25',
      notes: '',
      receiptUrl: 'javascript:alert(1)',
      receiptName: 'bad',
      recurringId: null,
      debtId: null,
      goalId: null,
      isInitialDebt: false,
      createdAt: 1,
      updatedAt: 1
    });
    const res = sanitizeLedger(base);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.ledger.transactions[0].receiptUrl, null);
      assert.equal(res.ledger.transactions[0].receiptName, null);
    }

    const bad = createEmptyLedger('fr');
    bad.transactions.push({ ...base.transactions[0], amount: -50 });
    assert.equal(sanitizeLedger(bad).ok, false);
  });
});

describe('Accounting logic', () => {
  it('computes wallet balances, transfers, fees, archived accounts, and metrics', () => {
    const l = createEmptyLedger('fr');
    l.wallets[0].openingBalance = 20000;
    l.wallets[1].openingBalance = 50000;
    l.wallets[3].openingBalance = 99999;
    l.wallets[3].archived = true;

    l.transactions = [
      {
        id: 't1', type: 'income', amount: 100000, fee: 0, walletId: 'w_bank', toWalletId: null,
        categoryId: 'cat_salary', title: 'Pay', date: '2026-12-01', notes: '', receiptUrl: null,
        receiptName: null, recurringId: null, debtId: null, goalId: null, isInitialDebt: false, createdAt: 1, updatedAt: 1
      },
      {
        id: 't2', type: 'expense', amount: 15000, fee: 200, walletId: 'w_cash', toWalletId: null,
        categoryId: 'cat_food', title: 'Food', date: '2026-12-05', notes: '', receiptUrl: null,
        receiptName: null, recurringId: null, debtId: null, goalId: null, isInitialDebt: false, createdAt: 2, updatedAt: 2
      },
      {
        id: 't3', type: 'transfer', amount: 10000, fee: 300, walletId: 'w_bank', toWalletId: 'w_cash',
        categoryId: null, title: 'Move', date: '2026-12-06', notes: '', receiptUrl: null,
        receiptName: null, recurringId: null, debtId: null, goalId: null, isInitialDebt: false, createdAt: 3, updatedAt: 3
      }
    ];

    assert.equal(walletBalance(l, 'w_cash'), 20000 - 15200 + 10000);
    assert.equal(walletBalance(l, 'w_bank'), 50000 + 100000 - 10300);
    assert.equal(totalNetBalance(l), walletBalance(l, 'w_cash') + walletBalance(l, 'w_bank'));
    assert.equal(categorySpentInMonth(l, 'cat_food', '2026-12'), 15000);

    const mWithFees = monthMetrics(l, '2026-12');
    assert.equal(mWithFees.income, 100000);
    assert.equal(mWithFees.rawExpense, 15000);
    assert.equal(mWithFees.totalFees, 500);
    assert.equal(mWithFees.expenses, 15500);

    l.settings.includeFeesInExpenses = false;
    assert.equal(monthMetrics(l, '2026-12').expenses, 15000);
    assert.equal(formatXAF(125000), '125 000 FCFA');
    assert.equal(formatXAF(-5000), '-5 000 FCFA');
  });

  it('tracks debt stats, recurring due dates, CSV escaping, and contact links', () => {
    const l = createEmptyLedger('fr');
    const debt = {
      id: 'd1', kind: 'lent' as const, person: 'Friend', contact: '+237 670 000 000',
      amount: 20000, paidAmount: 0, walletId: 'w_cash', date: '2026-12-01', dueDate: '2026-12-10',
      notes: '', status: 'active' as const, initialLogged: true, updatedAt: 1
    };
    l.debts.push(debt);
    l.transactions.push({
      id: 'r1', type: 'debt_in', amount: 8000, fee: 0, walletId: 'w_cash', toWalletId: null,
      categoryId: null, title: 'Repay', date: '2026-12-08', notes: '', receiptUrl: null,
      receiptName: null, recurringId: null, debtId: 'd1', goalId: null, isInitialDebt: false, createdAt: 2, updatedAt: 2
    });

    const st = debtStats(l, debt, '2026-12-25');
    assert.equal(st.paid, 8000);
    assert.equal(st.remaining, 12000);
    assert.equal(st.pct, 40);
    assert.equal(st.settled, false);
    assert.equal(st.overdue, true);

    assert.equal(advanceDueDate('2026-01-15', 'monthly'), '2026-02-15');
    assert.equal(csvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
    assert.ok(buildCsv(l.transactions, l.categories, l.wallets, 'fr').startsWith('\uFEFF'));

    assert.deepEqual(parseContactLink('user@example.com'), {
      href: 'mailto:user@example.com',
      type: 'mailto',
      label: 'user@example.com'
    });
    assert.deepEqual(parseContactLink('+237 670 000 000'), {
      href: 'tel:+237670000000',
      type: 'tel',
      label: '+237 670 000 000'
    });
    assert.equal(parseContactLink('not a contact'), null);
  });
});

describe('i18n parity and anti-AI-slop audit', () => {
  it('keeps 100% key parity between French and English dictionaries', () => {
    const frKeys = Object.keys(DICT.fr).sort();
    const enKeys = Object.keys(DICT.en).sort();
    assert.deepEqual(frKeys, enKeys);
    assert.deepEqual(Object.keys(DICT.fr.freq).sort(), Object.keys(DICT.en.freq).sort());
    assert.deepEqual(Object.keys(DICT.fr.walletTypes).sort(), Object.keys(DICT.en.walletTypes).sort());
    assert.equal(DICT.fr.months.length, 12);
    assert.equal(DICT.en.months.length, 12);
    assert.equal(DICT.fr.monthsLong.length, 12);
    assert.equal(DICT.en.monthsLong.length, 12);
  });

  it('passes static anti-slop, accessibility, and zero-fake-data checks', () => {
    const files = [...walkFiles(path.join(ROOT, 'src')), path.join(ROOT, 'README.md')];
    const emojiRe = /[\p{Emoji_Presentation}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    const forbiddenStrings = ['Marché Mokolo', 'Jean-Paul', 'Made with AI', 'demoMode', 'loadDemo', 'sampleData'];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(ROOT, file);

      assert.equal(content.includes('\u2014'), false, `Em dash found in ${rel}`);
      assert.equal(emojiRe.test(content), false, `Emoji found in ${rel}`);
      assert.equal(/\bInter\b/.test(content), false, `Inter font found in ${rel}`);
      assert.equal(/(linear|radial)-gradient/i.test(content), false, `Gradient found in ${rel}`);
      assert.equal(/text-transform\s*:\s*uppercase/i.test(content), false, `Uppercase CSS found in ${rel}`);
      assert.equal(/border-left\s*:\s*[3-9]px/i.test(content), false, `Decorative left stripe found in ${rel}`);
      assert.equal(/border-radius\s*:\s*999/.test(content), false, `Pill radius found in ${rel}`);
      for (const bad of forbiddenStrings) {
        assert.equal(content.includes(bad), false, `Forbidden string "${bad}" found in ${rel}`);
      }

      if (rel === 'src/components/Dialogs.tsx') {
        assert.equal(
          content.includes("minHeight: 0, flex: 1"),
          false,
          'WebKit dialog collapse pattern detected in Dialogs.tsx'
        );
      }

      if (rel.endsWith('.tsx')) {
        assert.equal(/role="dialog"/.test(content), false, `Redundant role="dialog" in ${rel}`);
        assert.equal(/aria-modal/.test(content), false, `Redundant aria-modal in ${rel}`);
        const buttons = content.match(/<button\b[^>]*>/g) || [];
        for (const tag of buttons) {
          assert.ok(
            /\btype="(button|submit|reset)"/.test(tag),
            `Button missing explicit type in ${rel}: ${tag}`
          );
        }
      }
    }
  });
});

describe('SEO metadata, crawlability, and structured data', () => {
  it('provides valid robots.txt and sitemap.xml definitions', () => {
    const r = robots();
    assert.equal(r.sitemap, `${SITE_URL}/sitemap.xml`);
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    assert.ok(rules.some((rule) => Array.isArray(rule.disallow) && rule.disallow.includes('/api/')));

    const sm = sitemap();
    const urls = sm.map((entry) => entry.url);
    assert.deepEqual(urls, [
      `${SITE_URL}/`,
      `${SITE_URL}/faq`,
      `${SITE_URL}/privacy`,
      `${SITE_URL}/terms`
    ]);
  });

  it('produces honest schema.org JSON-LD without fake reviews or ratings', () => {
    assert.ok(DEFAULT_TITLE.length >= 30 && DEFAULT_TITLE.length <= 65);
    assert.ok(DEFAULT_DESCRIPTION.length >= 110 && DEFAULT_DESCRIPTION.length <= 165);

    const homeLd = JSON.stringify(buildHomeJsonLd());
    assert.ok(homeLd.includes('WebApplication'));
    assert.ok(homeLd.includes('FinanceApplication'));
    assert.ok(homeLd.includes('"priceCurrency":"XAF"'));
    assert.equal(/aggregateRating|reviewCount|ratingValue/i.test(homeLd), false);

    const faqLd = JSON.stringify(buildFaqJsonLd());
    assert.ok(faqLd.includes('FAQPage'));
    assert.ok(faqLd.includes('BreadcrumbList'));
    assert.ok(FAQ_ITEMS.length >= 5);
  });

  it('has a compressed Open Graph image and exactly one H1 on static SEO pages', () => {
    const ogPath = path.join(ROOT, 'public', 'og-image.png');
    assert.ok(fs.existsSync(ogPath), 'public/og-image.png must exist');
    const stat = fs.statSync(ogPath);
    assert.ok(stat.size > 5_000 && stat.size < 120_000, `Unexpected OG image size: ${stat.size}`);

    const staticPages = [
      'src/app/faq/page.tsx',
      'src/app/privacy/page.tsx',
      'src/app/terms/page.tsx',
      'src/app/not-found.tsx'
    ];
    for (const rel of staticPages) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      const h1Matches = content.match(/<h1[\s>]/g) || [];
      assert.equal(h1Matches.length, 1, `Expected exactly 1 <h1> in ${rel}, found ${h1Matches.length}`);
    }
  });
});

