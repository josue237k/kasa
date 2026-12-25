# Kasa · Personal Money Tracker & Expenses (XAF / FCFA)

Bilingual (**English / Français**) personal finance tracker built for **XAF / FCFA** with instant local-first storage, 2-second Quick-Log entry, and optional **Firebase Auth (Email/Password) + Cloud Firestore** cross-device sync.

- **Live Production App (Vercel)**: https://kasa-fcfa.vercel.app
- **Source & CI (GitHub)**: https://github.com/josue237k/kasa

## Highlights
- **2-Second Quick-Log Bar & 1-Tap FCFA Chips**: Log daily expenses or income right from Overview (`+500`, `+1k`, `+2k`, `+5k`, `+10k`), or press `N` anywhere to open the transaction form (`Enter` saves).
- **1-Step Starting Balances Setup**: Switch from sample data to your real **Cash**, **Bank Account**, **MTN MoMo**, and **Orange Money** balances in one screen.
- **Transfers & Mobile Money Fees**: Optional fee field on expenses, recurring bills, debt repayments, and wallet-to-wallet transfers.
- **Monthly Budgets & Alerts**: Safe-daily-spend pace indicator, category progress bars, and real-time 80% / 100% alerts.
- **Interactive SVG Charts & Insights**: 6-month income vs expense bars, net cash flow trend, category donut, fees breakdown, and month-over-month comparisons.
- **Recurring Bills, Savings Goals & Loans/Debts**: One-click **Mark as Paid**, goal progress rings, partial debt repayments, and clickable `tel:` / `mailto:` contact links.
- **Receipts, Exports & Installable PWA**: On-device receipt image compression (`<= 320 KB`), UTF-8 CSV export, JSON backup/import, printable reports, light/dark themes, and installable web app manifest.

## Project Structure
```text
kasa/
├── public/
│   ├── index.html           # Self-contained Kasa web app (zero build step)
│   ├── 404.html             # Standalone bilingual 404 page
│   ├── manifest.json        # Installable PWA web app manifest
│   ├── icon-192.png         # PWA app icon (192x192)
│   └── icon-512.png         # PWA app icon (512x512)
├── tests/
│   └── kasa.test.js         # Automated node:test suite (accounting, security, i18n, UI, rules)
├── .github/workflows/
│   └── ci.yml               # GitHub Actions CI test runner & GitHub Pages deployment
├── vercel.json              # Vercel static hosting & security headers config
├── firebase.json            # Firebase Hosting, Auth & Firestore config
├── firestore.rules          # Strict per-user Firestore Security Rules
├── firestore.indexes.json   # Firestore index definitions
├── .firebaserc.example      # Copy to .firebaserc with your Firebase project ID
└── package.json             # Zero-dependency test & local server scripts
```

## Local Development & Automated Tests

Run the full automated test suite (requires Node.js 18+):
```bash
npm test
```

Serve locally on port `8765`:
```bash
npm run serve
```

## Hosting & Optional Cloud Sync

### Vercel (Primary Web Hosting)
Connected directly to GitHub with `outputDirectory: "public"` and security headers in `vercel.json`. Every push to `main` deploys automatically to production, and pull requests receive preview URLs.

### GitHub Pages (Static Mirror)
`.github/workflows/ci.yml` runs `npm test` on every push and deploys `./public` to GitHub Pages after tests pass.

### Optional Firebase Cloud Sync (Free Spark Plan Compatible)
1. Create a project at [Firebase Console](https://console.firebase.google.com/), enable **Authentication -> Email/Password**, and create a **Cloud Firestore** database.
2. Copy `.firebaserc.example` to `.firebaserc` with your project ID and deploy rules:
   ```bash
   npx -y firebase-tools@latest deploy --only firestore:rules --non-interactive
   ```
3. In Kasa -> **Settings -> Cloud Sync · Firebase Auth & Firestore**, paste your Firebase Web `firebaseConfig` object, click **Save & Connect Firebase**, sign in, and click **Upload local data to cloud**.
