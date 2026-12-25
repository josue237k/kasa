import type { Metadata } from 'next';
import Link from 'next/link';
import { KasaMark } from '@/lib/icons';
import { buildBreadcrumbJsonLd, OG_IMAGE_ALT, OG_IMAGE_PATH, SITE_URL } from '@/lib/seo';

const PRIVACY_DESC =
  'Politique de confidentialité de Kasa : hachage scrypt, cookie HttpOnly, stockage privé Vercel Blob, absence de suivi tiers et suppression définitive du compte.';

export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  description: PRIVACY_DESC,
  alternates: {
    canonical: '/privacy'
  },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/privacy`,
    title: 'Politique de confidentialité | Kasa',
    description: PRIVACY_DESC,
    images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: OG_IMAGE_ALT, type: 'image/png' }]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Politique de confidentialité | Kasa',
    description: PRIVACY_DESC,
    images: [{ url: OG_IMAGE_PATH, alt: OG_IMAGE_ALT }]
  }
};

export default function PrivacyPage() {
  const year = new Date().getFullYear();
  const breadcrumb = buildBreadcrumbJsonLd([
    { name: 'Accueil', path: '/' },
    { name: 'Confidentialité', path: '/privacy' }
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
        <h1>Politique de confidentialité</h1>
        <p className="small muted">Dernière mise à jour : décembre 2026</p>

        <h2>1. Données enregistrées</h2>
        <p>
          Lorsque vous créez un compte sur Kasa, nous enregistrons uniquement les informations nécessaires au fonctionnement de votre espace personnel :
        </p>
        <ul>
          <li>Votre nom affiché et votre adresse e-mail.</li>
          <li>L’empreinte sécurisée de votre mot de passe (hachage cryptographique <code>scrypt</code> avec sel aléatoire). Votre mot de passe en clair n’est jamais stocké.</li>
          <li>Vos données financières saisies manuellement (comptes, catégories, opérations, budgets, factures récurrentes, objectifs d’épargne, prêts et dettes) ainsi que les reçus que vous choisissez d’importer.</li>
        </ul>

        <h2>2. Stockage et sécurité</h2>
        <p>
          Vos données et vos reçus sont stockés dans un espace privé (Vercel Blob en accès privé) isolé par identifiant de compte. Les sessions utilisent un cookie signé <code>HttpOnly</code>, <code>SameSite=Lax</code> et chiffré via HTTPS en production.
        </p>

        <h2>3. Aucune publicité ni suivi tiers</h2>
        <p>
          Kasa ne vend pas vos données, n’affiche aucune publicité et ne charge aucun script de suivi ou d’analyse tiers. La police de caractères (Plus Jakarta Sans) est auto-hébergée avec l’application.
        </p>

        <h2>4. Préférences locales</h2>
        <p>
          Seules vos préférences d’affichage (thème clair/sombre et langue d’interface FR/EN) sont mémorisées localement dans votre navigateur via <code>localStorage</code>.
        </p>

        <h2>5. Export et suppression</h2>
        <p>
          Depuis l’onglet Paramètres, vous pouvez à tout moment exporter vos données (CSV ou JSON), les réinitialiser à 0 FCFA ou supprimer définitivement votre compte, vos opérations et vos reçus du serveur après confirmation de votre mot de passe.
        </p>

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '36px 0' }} />

        <h2 style={{ fontSize: 22, marginTop: 0 }}>Privacy Policy (English)</h2>
        <p className="small muted">Last updated: December 2026</p>

        <p>
          Kasa stores only your display name, email address, a salted <code>scrypt</code> password hash, the financial records you enter manually, and any receipts you choose to upload. All records and receipt images are stored privately in access-controlled server storage (private Vercel Blob) and served only to your authenticated session via a signed <code>HttpOnly</code> cookie.
        </p>
        <p>
          There are no ads, no third-party analytics trackers, and no external font requests (Plus Jakarta Sans is self-hosted). You can export your data (CSV/JSON), reset it to 0 FCFA, or permanently delete your account and uploaded receipts at any time inside Settings.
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
