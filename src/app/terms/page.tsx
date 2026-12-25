import type { Metadata } from 'next';
import Link from 'next/link';
import { KasaMark } from '@/lib/icons';
import { buildBreadcrumbJsonLd, OG_IMAGE_ALT, OG_IMAGE_PATH, SITE_URL } from '@/lib/seo';

const TERMS_DESC =
  'Conditions d’utilisation de Kasa, application personnelle de suivi de budget et de dépenses en FCFA (XAF).';

export const metadata: Metadata = {
  title: 'Conditions d’utilisation',
  description: TERMS_DESC,
  alternates: {
    canonical: '/terms'
  },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/terms`,
    title: 'Conditions d’utilisation | Kasa',
    description: TERMS_DESC,
    images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: OG_IMAGE_ALT, type: 'image/png' }]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Conditions d’utilisation | Kasa',
    description: TERMS_DESC,
    images: [{ url: OG_IMAGE_PATH, alt: OG_IMAGE_ALT }]
  }
};

export default function TermsPage() {
  const year = new Date().getFullYear();
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Accueil', path: '/' },
    { name: 'Conditions', path: '/terms' }
  ]);

  return (
    <div className="auth-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
      />

      <header className="auth-header">
        <div className="auth-header-inner">
          <Link href="/" className="brand-link">
            <KasaMark size={26} />
            <span>Kasa</span>
          </Link>
          <Link href="/" className="btn btn-sm">Retour à Kasa</Link>
        </div>
      </header>

      <main className="prose-wrap">
        <h1>Conditions d’utilisation</h1>
        <p className="small muted">Dernière mise à jour : décembre 2026</p>

        <h2>1. Objet du service</h2>
        <p>
          Kasa est un outil personnel de suivi de budget et de dépenses en FCFA (XAF). Kasa n’est ni une banque, ni un service de paiement, ni un conseiller financier, fiscal ou juridique.
        </p>

        <h2>2. Votre compte</h2>
        <p>
          Vous êtes responsable de la confidentialité de vos identifiants et de l’exactitude des montants enregistrés dans votre compte. Aucun compte n’est pré-rempli avec des opérations fictives.
        </p>

        <h2>3. Vos données et sauvegardes</h2>
        <p>
          Bien que vos données soient sauvegardées côté serveur dans un stockage privé, nous vous recommandons d’effectuer régulièrement un export JSON depuis l’onglet Paramètres pour conserver une copie locale.
        </p>

        <h2>4. Disponibilité et garanties</h2>
        <p>
          Le service est fourni tel quel, sans garantie d’absence d’interruption ou d’erreur. L’éditeur ne peut être tenu responsable des décisions financières prises à partir des informations saisies dans l’application.
        </p>

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '36px 0' }} />

        <h2 style={{ fontSize: 22, marginTop: 0 }}>Terms of Use (English)</h2>
        <p className="small muted">Last updated: December 2026</p>

        <p>
          Kasa is a personal finance tracking application for FCFA (XAF). It is not a bank, payment processor, or licensed financial, tax, or legal advisor. You are responsible for safeguarding your account credentials and verifying the figures you enter. No account is pre-filled with sample data.
        </p>
        <p>
          The service is provided as-is without warranty of uninterrupted availability. Keep periodic JSON backups from Settings for your own records.
        </p>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>© {year} Kasa</span>
          <nav className="footer-links" aria-label="Links">
            <Link href="/faq">FAQ</Link>
            <Link href="/privacy">Confidentialité</Link>
            <Link href="/terms">Conditions</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
