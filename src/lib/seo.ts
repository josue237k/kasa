export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://kasa-fcfa.vercel.app').replace(/\/+$/, '');
export const SITE_NAME = 'Kasa';
export const DEFAULT_TITLE = 'Kasa - Suivi de budget et dépenses en FCFA (XAF)';
export const DEFAULT_TITLE_EN = 'Kasa - Personal Budget and Expense Tracker in FCFA (XAF)';
export const DEFAULT_DESCRIPTION =
  'Gérez vos finances personnelles en FCFA (XAF) : Espèces, Banque, MTN MoMo et Orange Money. Budgets mensuels, factures, épargne et prêts dans un compte privé.';
export const OG_IMAGE_PATH = '/og-image.png';
export const OG_IMAGE_ALT = 'Kasa - Suivi personnel de budget et dépenses en FCFA (XAF)';

export const SEO_KEYWORDS = [
  'Kasa',
  'suivi dépenses FCFA',
  'gestion budget FCFA',
  'finances personnelles XAF',
  'application budget Cameroun',
  'application dépenses Afrique centrale',
  'suivi MTN MoMo',
  'suivi Orange Money',
  'budget mensuel FCFA',
  'gestion épargne FCFA',
  'suivi prêts et dettes',
  'FCFA expense tracker'
];

export interface FaqEntry {
  questionFr: string;
  answerFr: string;
  questionEn: string;
  answerEn: string;
}

export const FAQ_ITEMS: FaqEntry[] = [
  {
    questionFr: 'Qu’est-ce que Kasa ?',
    answerFr:
      'Kasa est une application web personnelle de suivi de budget et de dépenses conçue pour le FCFA (XAF). Elle permet de réunir vos comptes Espèces, Banque, MTN MoMo et Orange Money dans un seul espace privé.',
    questionEn: 'What is Kasa?',
    answerEn:
      'Kasa is a personal budget and expense tracker built for FCFA (XAF). It brings your Cash, Bank, MTN MoMo, and Orange Money accounts together in one private workspace.'
  },
  {
    questionFr: 'Mon compte démarre-t-il avec des données fictives ?',
    answerFr:
      'Non. Chaque nouveau compte commence à 0 FCFA sans aucune opération, budget ou dette pré-remplie. Vous saisissez uniquement vos soldes réels et vos propres dépenses.',
    questionEn: 'Does my account start with sample or fake data?',
    answerEn:
      'No. Every new account starts clean at 0 FCFA with zero pre-filled transactions, budgets, or debts. You only record your real balances and expenses.'
  },
  {
    questionFr: 'Mes données financières sont-elles synchronisées entre mes appareils ?',
    answerFr:
      'Oui. Après la création de votre compte, vos comptes, opérations, budgets, factures, objectifs, dettes et reçus photo sont sauvegardés dans un espace privé côté serveur. Vous les retrouvez automatiquement sur téléphone et ordinateur en vous connectant.',
    questionEn: 'Is my financial data synced across devices?',
    answerEn:
      'Yes. Once you create an account, your wallets, transactions, budgets, recurring bills, savings goals, debts, and receipt photos are saved privately on the server so you can access them on mobile and desktop.'
  },
  {
    questionFr: 'Comment sont protégés mon mot de passe et mes données ?',
    answerFr:
      'Votre mot de passe est haché avec scrypt et un sel aléatoire unique, et votre session repose sur un cookie signé HttpOnly transmis en HTTPS. Kasa ne contient ni publicité ni script de suivi tiers.',
    questionEn: 'How are my password and data protected?',
    answerEn:
      'Your password is hashed with scrypt and a unique random salt, and sessions use a signed HttpOnly cookie over HTTPS. Kasa includes no ads and no third-party tracking scripts.'
  },
  {
    questionFr: 'Puis-je suivre les frais MTN MoMo et Orange Money ?',
    answerFr:
      'Oui. Chaque dépense ou transfert accepte un champ de frais en FCFA. Vous pouvez choisir dans les Paramètres d’inclure ou non ces frais dans le total de vos dépenses mensuelles.',
    questionEn: 'Can I track MTN MoMo and Orange Money transfer fees?',
    answerEn:
      'Yes. Every expense or transfer includes an optional fee field in FCFA. You can choose in Settings whether fees count toward your monthly expenses.'
  },
  {
    questionFr: 'Puis-je exporter ou supprimer définitivement mes données ?',
    answerFr:
      'Oui. Vous pouvez exporter vos opérations en CSV, télécharger une sauvegarde complète en JSON, réinitialiser vos données à 0 FCFA ou supprimer définitivement votre compte et vos reçus depuis les Paramètres.',
    questionEn: 'Can I export or permanently delete my data?',
    answerEn:
      'Yes. You can export transactions to CSV, download a full JSON backup, reset your data to 0 FCFA, or permanently delete your account and uploaded receipts from Settings.'
  }
];

export function buildHomeJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        description: DEFAULT_DESCRIPTION,
        inLanguage: ['fr', 'en']
      },
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/#app`,
        name: SITE_NAME,
        url: SITE_URL,
        description: DEFAULT_DESCRIPTION,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Web, iOS, Android',
        browserRequirements: 'Requires JavaScript',
        inLanguage: ['fr', 'en'],
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'XAF'
        },
        featureList: [
          'Suivi des comptes Espèces, Banque, MTN MoMo et Orange Money en FCFA (XAF)',
          'Enregistrement des dépenses, revenus, transferts et frais',
          'Budgets mensuels global et par catégorie',
          'Factures récurrentes avec échéances',
          'Objectifs d’épargne et suivi des prêts et dettes',
          'Export CSV et sauvegarde JSON',
          'Compte privé synchronisé entre appareils'
        ],
        image: `${SITE_URL}${OG_IMAGE_PATH}`
      }
    ]
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`
    }))
  };
}

export function buildFaqJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.questionFr,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answerFr
          }
        }))
      },
      buildBreadcrumbJsonLd([
        { name: 'Accueil', path: '/' },
        { name: 'Questions fréquentes', path: '/faq' }
      ])
    ]
  };
}
