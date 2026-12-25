'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const PUB_INDEX = path.join(ROOT, 'public', 'index.html');
const PUB_404 = path.join(ROOT, 'public', '404.html');
const PUB_MANIFEST = path.join(ROOT, 'public', 'manifest.json');
const README = path.join(ROOT, 'README.md');
const FB_JSON = path.join(ROOT, 'firebase.json');
const VERCEL_JSON = path.join(ROOT, 'vercel.json');

const htmlIndex = fs.readFileSync(PUB_INDEX, 'utf8');
const html404 = fs.readFileSync(PUB_404, 'utf8');
const readmeTxt = fs.readFileSync(README, 'utf8');
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function extractScript(html) {
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m, 'Expected inline <script> block');
  return m[1];
}

function bootKasaVm(initialStorage = {}) {
  const els = {};
  const toasts = [];
  function makeEl(id = '') {
    const attrs = {};
    const classes = new Set();
    return {
      id,
      tagName: 'DIV',
      innerHTML: '',
      textContent: '',
      value: '',
      checked: false,
      dataset: {},
      style: {},
      isConnected: true,
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        toggle: (c, f) => {
          if (f === undefined) { classes.has(c) ? classes.delete(c) : classes.add(c); }
          else { f ? classes.add(c) : classes.delete(c); }
        },
        contains: (c) => classes.has(c)
      },
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      addEventListener: () => {},
      querySelector: () => makeEl('child'),
      querySelectorAll: () => [],
      appendChild: (child) => {
        if (id === 'toastStack') toasts.push(child);
      },
      remove: () => {},
      focus: () => {},
      click: () => {}
    };
  }
  const getEl = (id) => (els[id] || (els[id] = makeEl(id)));
  const store = { ...initialStorage };

  const sandbox = {
    console,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    RegExp,
    Error,
    Promise,
    setTimeout: () => 0,
    clearTimeout: () => {},
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    history: { pushState: (_s, _t, url) => { sandbox.window.location.hash = url; } },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    Blob: function Blob(parts) { this.parts = parts; },
    window: null,
    document: null
  };
  sandbox.window = {
    innerWidth: 1280,
    location: { hash: '', protocol: 'https:' },
    addEventListener: () => {},
    scrollTo: () => {},
    print: () => {},
    matchMedia: () => ({ matches: false })
  };
  sandbox.document = {
    title: '',
    head: makeEl('head'),
    documentElement: makeEl('html'),
    body: makeEl('body'),
    getElementById: getEl,
    createElement: (tag) => { const e = makeEl(tag); e.tagName = tag.toUpperCase(); return e; },
    querySelector: () => makeEl('qs'),
    querySelectorAll: () => [],
    addEventListener: () => {}
  };

  const hooked = extractScript(htmlIndex).replace(
    '  // Initial render\n  render();',
    `  window.__KASA__ = {
      DICT,
      getState: () => state,
      setState: (s) => { state = s; render(); },
      createDemoState,
      createEmptyState,
      migrateState,
      esc,
      csvCell,
      safeReceiptUrl,
      isValidDateISO,
      renderContactHtml,
      advanceDueDate,
      formatXAF,
      formatCompact,
      walletBalance,
      totalNetBalance,
      monthMetrics,
      categorySpentInMonth,
      debtStats,
      deleteTransaction,
      syncGoalAfterChange,
      syncDebtAfterChange,
      navigate,
      render,
      setSelectedMonth: (mk) => { selectedMonth = mk; render(); },
      getSelectedMonth: () => selectedMonth,
      setGoalsTab: (gt) => { goalsTab = gt; render(); },
      openQuickStartModal,
      openTransactionModal,
      openWalletModal,
      openBudgetModal,
      openCategoriesModal,
      openRecurringModal,
      openGoalModal,
      openDebtModal
    };
    // Initial render
    render();`
  );

  vm.runInNewContext(hooked, sandbox, { filename: 'public/index.html' });
  return { K: sandbox.window.__KASA__, getEl, store, toasts, document: sandbox.document };
}

describe('1. Static & Hosting Configuration Integrity', () => {
  it('parses inline scripts and JSON configurations without syntax errors', () => {
    new vm.Script(extractScript(htmlIndex), { filename: 'index.js' });
    new vm.Script(extractScript(html404), { filename: '404.js' });
    const fb = JSON.parse(fs.readFileSync(FB_JSON, 'utf8'));
    const vc = JSON.parse(fs.readFileSync(VERCEL_JSON, 'utf8'));
    const mf = JSON.parse(fs.readFileSync(PUB_MANIFEST, 'utf8'));
    assert.equal(fb.hosting.public, 'public');
    assert.equal(fb.hosting.rewrites, undefined);
    assert.equal(vc.outputDirectory, 'public');
    assert.equal(mf.short_name, 'Kasa');
    for (const icon of mf.icons) {
      const iconPath = path.join(ROOT, 'public', icon.src.replace(/^\.\//, ''));
      const bytes = fs.readFileSync(iconPath);
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${icon.src} must be a valid PNG`);
    }
  });

  it('enforces design & content rules (no em dashes, emoji, gradients, Inter, uppercase eyebrows, or untyped buttons)', () => {
    for (const [name, content] of [['public/index.html', htmlIndex], ['public/404.html', html404], ['README.md', readmeTxt]]) {
      assert.ok(!content.includes('\u2014'), `${name} must not contain em dashes`);
      assert.ok(!emojiRe.test(content), `${name} must not contain literal emoji`);
      assert.ok(!/made with ai/i.test(content), `${name} must not contain "Made with AI"`);
      assert.ok(!/\bInter\b/.test(content), `${name} must not reference Inter font`);
    }
    for (const [name, content] of [['public/index.html', htmlIndex], ['public/404.html', html404]]) {
      assert.ok(!/linear-gradient|radial-gradient/i.test(content), `${name} must not use CSS gradients`);
      assert.ok(!/text-transform:\s*uppercase/i.test(content), `${name} must not use uppercase eyebrow labels`);
      assert.ok(!/border-left:\s*4px/i.test(content), `${name} must not use decorative 4px left stripes`);
      assert.ok(content.includes('rel="icon"'), `${name} must include favicons`);
      assert.ok(content.includes('name="description"'), `${name} must include meta description`);
      assert.ok(content.includes('IBM+Plex+Sans'), `${name} must load IBM Plex Sans`);
      const untypedBtns = [...content.matchAll(/<button\b[^>]*>/g)].map(m => m[0]).filter(tag => !/\btype=/.test(tag));
      assert.deepEqual(untypedBtns, [], `${name} has <button> tags without explicit type attribute`);
    }
  });
});

describe('2. Bilingual i18n Parity & Security Helpers', () => {
  const { K } = bootKasaVm();

  it('maintains 100% EN/FR dictionary key parity', () => {
    assert.deepEqual(Object.keys(K.DICT.en).sort(), Object.keys(K.DICT.fr).sort());
    assert.deepEqual(Object.keys(K.DICT.en.nav).sort(), Object.keys(K.DICT.fr.nav).sort());
    assert.deepEqual(Object.keys(K.DICT.en.freq).sort(), Object.keys(K.DICT.fr.freq).sort());
    assert.deepEqual(Object.keys(K.DICT.en.walletTypes).sort(), Object.keys(K.DICT.fr.walletTypes).sort());
  });

  it('escapes HTML, validates receipt URLs, guards CSV formula injection, and links contacts safely', () => {
    assert.equal(K.esc('<script>"alert(\'&xss\')"</script>'), '&lt;script&gt;&quot;alert(&#39;&amp;xss&#39;)&quot;&lt;/script&gt;');
    assert.equal(K.safeReceiptUrl('javascript:alert(1)'), '');
    assert.equal(K.safeReceiptUrl('http://insecure.example.com/r.jpg'), '');
    assert.equal(K.safeReceiptUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
    assert.equal(K.safeReceiptUrl('https://cdn.example.com/receipt.jpg'), 'https://cdn.example.com/receipt.jpg');
    assert.equal(K.safeReceiptUrl('data:image/jpeg;base64,/9j/4AAQ'), 'data:image/jpeg;base64,/9j/4AAQ');

    assert.equal(K.csvCell('=CMD()'), `"'=CMD()"`);
    assert.equal(K.csvCell('+237677000000'), `"'+237677000000"`);
    assert.equal(K.csvCell('Lunch "Chez Wou"'), `"Lunch ""Chez Wou"""`);

    assert.ok(K.renderContactHtml('+237 677 12 34 56').includes('href="tel:+237677123456"'));
    assert.ok(K.renderContactHtml('hello@kasa.cm').includes('href="mailto:hello@kasa.cm"'));
    assert.ok(!K.renderContactHtml('<img src=x onerror=1>').includes('<img'));
  });
});

describe('3. Financial Accounting (Wallets, Fees, Transfers, Monthly Metrics)', () => {
  it('computes accurate positive balances across all demo wallets', () => {
    const { K } = bootKasaVm();
    assert.equal(K.walletBalance('w_cash'), 17000);
    assert.equal(K.walletBalance('w_bank'), 1644950);
    assert.equal(K.walletBalance('w_momo'), 198750);
    assert.equal(K.walletBalance('w_om'), 82550);
    assert.equal(K.totalNetBalance(), 1943250);
  });

  it('handles income, expenses with fees, wallet transfers with fees, and archived wallets accurately', () => {
    const { K } = bootKasaVm();
    const empty = K.createEmptyState('en', 'light');
    empty.wallets.find(w => w.id === 'w_bank').openingBalance = 500000;
    empty.wallets.find(w => w.id === 'w_momo').openingBalance = 50000;
    K.setState(empty);

    const mk = K.getSelectedMonth();
    const date = `${mk}-10`;
    empty.transactions.push(
      { id: 't1', type: 'income', amount: 200000, fee: 0, walletId: 'w_bank', toWalletId: null, categoryId: 'cat_salary', title: 'Salary', date, notes: '', receiptData: null, receiptName: null, recurringId: null, debtId: null, goalId: null, isInitialDebt: false, createdAt: 1, updatedAt: 1 },
      { id: 't2', type: 'transfer', amount: 100000, fee: 1000, walletId: 'w_bank', toWalletId: 'w_momo', categoryId: null, title: 'Top-up', date, notes: '', receiptData: null, receiptName: null, recurringId: null, debtId: null, goalId: null, isInitialDebt: false, createdAt: 2, updatedAt: 2 },
      { id: 't3', type: 'expense', amount: 25000, fee: 350, walletId: 'w_momo', toWalletId: null, categoryId: 'cat_food', title: 'Groceries', date, notes: '', receiptData: null, receiptName: null, recurringId: null, debtId: null, goalId: null, isInitialDebt: false, createdAt: 3, updatedAt: 3 }
    );

    assert.equal(K.walletBalance('w_bank'), 599000); // 500k + 200k - (100k + 1k)
    assert.equal(K.walletBalance('w_momo'), 124650); // 50k + 100k - (25k + 350)
    assert.equal(K.totalNetBalance(), 723650);

    const mIncl = K.monthMetrics(mk);
    assert.equal(mIncl.income, 200000);
    assert.equal(mIncl.rawExpense, 25000);
    assert.equal(mIncl.totalFees, 1350);
    assert.equal(mIncl.expenses, 26350);
    assert.equal(mIncl.net, 173650);

    empty.settings.includeFeesInExpenses = false;
    const mExcl = K.monthMetrics(mk);
    assert.equal(mExcl.expenses, 25000);

    empty.wallets.find(w => w.id === 'w_momo').archived = true;
    assert.equal(K.totalNetBalance(), 599000);
  });
});

describe('4. Recurring Bills, Goals, Debt Repayments & Undo Consistency', () => {
  it('advances recurring due dates across all frequencies', () => {
    const { K } = bootKasaVm();
    assert.equal(K.advanceDueDate('2026-05-10', 'weekly'), '2026-05-17');
    assert.equal(K.advanceDueDate('2026-05-10', 'monthly'), '2026-06-10');
    assert.equal(K.advanceDueDate('2026-05-10', 'quarterly'), '2026-08-10');
    assert.equal(K.advanceDueDate('2026-05-10', 'yearly'), '2027-05-10');
  });

  it('recomputes goal savedAmount and debt repayment stats on deleteTransaction', () => {
    const { K } = bootKasaVm();
    const st = K.getState();
    const laptopGoal = st.goals.find(g => g.id === 'goal_laptop');
    const initSaved = laptopGoal.savedAmount;
    const goalTx = st.transactions.find(tx => tx.goalId === 'goal_laptop' && tx.type === 'goal_contrib');
    K.deleteTransaction(goalTx.id);
    assert.equal(laptopGoal.savedAmount, initSaved - goalTx.amount);

    const jpDebt = st.debts.find(d => d.id === 'debt_jp');
    assert.equal(K.debtStats(jpDebt).paid, 25000);
    const repayTx = st.transactions.find(tx => tx.debtId === 'debt_jp' && !tx.isInitialDebt);
    K.deleteTransaction(repayTx.id);
    assert.equal(K.debtStats(jpDebt).paid, 0);
    assert.equal(jpDebt.paidAmount, 0);
    assert.equal(jpDebt.status, 'active');
  });
});

describe('5. All Views, Modals, Simplicity Flows & Firestore Schema Conformance', () => {
  it('renders all 11 routes in EN and FR and mounts all 8 modals cleanly', () => {
    const { K, getEl, document } = bootKasaVm();
    const st = K.getState();
    const routes = ['overview', 'transactions', 'budgets', 'wallets', 'recurring', 'goals', 'reports', 'settings', 'privacy', 'terms', 'nonexistent'];

    for (const lang of ['en', 'fr']) {
      st.settings.lang = lang;
      for (const route of routes) {
        K.navigate(route);
        const html = getEl('mainContent').innerHTML;
        assert.ok(html.length > 80, `Route ${route} (${lang}) rendered empty`);
        assert.ok(!html.includes('undefined'), `Route ${route} (${lang}) leaked undefined`);
        assert.ok(!html.includes('NaN'), `Route ${route} (${lang}) leaked NaN`);
        assert.ok(!html.includes('[object Object]'), `Route ${route} (${lang}) leaked [object Object]`);
        assert.ok(!html.includes('\u2014'), `Route ${route} (${lang}) leaked em dash`);
        assert.ok(!emojiRe.test(html), `Route ${route} (${lang}) leaked emoji`);
        assert.ok(document.title.includes('Kasa'));
        if (route === 'overview') {
          assert.ok(html.includes('id="quickLogForm"'), 'Overview must include Quick-Log bar');
        }
        if (route === 'goals') {
          for (const gt of ['goals', 'lent', 'borrowed']) {
            K.setGoalsTab(gt);
            assert.ok(!getEl('mainContent').innerHTML.includes('undefined'));
          }
          K.setGoalsTab('goals');
        }
      }
    }

    K.openQuickStartModal();
    assert.ok(getEl('modalBody').innerHTML.includes('qs_w_momo'));
    K.openTransactionModal();
    assert.ok(getEl('modalBody').innerHTML.includes('more-details'));
    K.openTransactionModal({ tx: st.transactions[0] });
    assert.ok(getEl('modalFooter').innerHTML.includes('data-del'));
    K.openWalletModal();
    K.openBudgetModal();
    K.openCategoriesModal();
    K.openRecurringModal();
    K.openGoalModal();
    K.openDebtModal();
  });

  it('migrates legacy emoji state and conforms strictly to firestore.rules schemas', () => {
    const { K } = bootKasaVm();
    const migrated = K.migrateState({
      isDemo: true,
      categories: [{ id: 'c1', icon: '\u{1F6D2}' }],
      goals: [{ id: 'g1', icon: '\u{1F6E1}\u{FE0F}' }],
      debts: [{ id: 'd1', contact: '+237 677 ···· 42' }],
      wallets: [{ id: 'w1', accountHint: '67x ····1204' }]
    });
    assert.equal(migrated.categories[0].icon, 'cart');
    assert.equal(migrated.goals[0].icon, 'shield');
    assert.equal(migrated.debts[0].contact, '');

    function assertSchema(obj, req, allow, label) {
      const ks = Object.keys(obj);
      for (const r of req) assert.ok(ks.includes(r), `${label} missing ${r}`);
      for (const k of ks) assert.ok(allow.includes(k), `${label} unexpected key ${k}`);
    }
    for (const sample of [K.createDemoState(), K.createEmptyState('fr', 'dark')]) {
      assertSchema(sample.settings, ['currency','lang','theme','overallMonthlyBudget','updatedAt'], ['currency','lang','theme','overallMonthlyBudget','displayName','includeFeesInExpenses','updatedAt'], 'settings');
      sample.wallets.forEach(w => assertSchema(w, ['id','name','type','openingBalance','color','archived','createdAt','updatedAt'], ['id','name','type','openingBalance','color','accountHint','archived','createdAt','updatedAt'], 'wallet'));
      sample.categories.forEach(c => assertSchema(c, ['id','nameEn','nameFr','type','icon','color','updatedAt'], ['id','nameEn','nameFr','type','icon','color','isDefault','updatedAt'], 'category'));
      sample.transactions.forEach(tx => assertSchema(tx, ['id','type','amount','fee','walletId','title','date','createdAt','updatedAt'], ['id','type','amount','fee','walletId','toWalletId','categoryId','title','date','notes','receiptData','receiptName','recurringId','debtId','goalId','isInitialDebt','createdAt','updatedAt'], 'tx'));
      sample.budgets.forEach(b => assertSchema(b, ['id','month','categoryId','limit','updatedAt'], ['id','month','categoryId','limit','updatedAt'], 'budget'));
      sample.recurring.forEach(r => assertSchema(r, ['id','title','amount','walletId','categoryId','frequency','nextDueDate','active','updatedAt'], ['id','title','amount','estimatedFee','walletId','categoryId','frequency','nextDueDate','lastPaidDate','active','notes','updatedAt'], 'recurring'));
      sample.goals.forEach(g => assertSchema(g, ['id','name','targetAmount','savedAmount','color','icon','updatedAt'], ['id','name','targetAmount','savedAmount','targetDate','walletId','color','icon','notes','updatedAt'], 'goal'));
      sample.debts.forEach(d => assertSchema(d, ['id','kind','person','amount','paidAmount','walletId','date','status','updatedAt'], ['id','kind','person','contact','amount','paidAmount','walletId','date','dueDate','notes','status','initialLogged','updatedAt'], 'debt'));
    }
  });
});
