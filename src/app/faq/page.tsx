import type { Metadata } from 'next';
import Link from 'next/link';
import { KasaMark } from '@/lib/icons';
import { buildFaqJsonLd, FAQ_ITEMS, OG_IMAGE_ALT, OG_IMAGE_PATH, SITE_URL } from '@/lib/seo';

const FAQ_TITLE = 'Questions fréquentes sur Kasa (FCFA / XAF)';
const FAQ_DESC =
  'Réponses sur le suivi des dépenses en FCFA, Espèces, Banque, MTN MoMo, Orange Money, la synchronisation multi-appareils et la sécurité de votre compte Kasa.';

export const metadata: Metadata = {
  title: FAQ_TITLE,
  description: FAQ_DESC,
  alternates: {
    canonical: '/faq'
  },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/faq`,
    title: `${FAQ_TITLE} | Kasa`,
    description: FAQ_DESC,
    images: [{ url: OG_IMAGE_PATH, width: 1200, height: 630, alt: OG_IMAGE_ALT, type: 'image/png' }]
  },
  twitter: {
    card: 'summary_large_image',
    title: `${FAQ_TITLE} | Kasa`,
    description: FAQ_DESC,
    images: [{ url: OG_IMAGE_PATH, alt: OG_IMAGE_ALT }]
  }
};

export default function FaqPage() {
  const year = new Date().getFullYear();
  const jsonLd = buildFaqJsonLd();

  return (
    <div className="auth-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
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
        <h1>Questions fréquentes</h1>
        <p className="small muted">
          Tout ce qu’il faut savoir pour gérer votre budget et vos dépenses en FCFA (XAF) avec Kasa.
        </p>

        {FAQ_ITEMS.map((item) => (
          <section key={item.questionFr}>
            <h2>{item.questionFr}</h2>
            <p>{item.answerFr}</p>
          </section>
        ))}

        <div style={{ marginTop: 28 }}>
          <Link href="/" className="btn btn-primary btn-sm">
            Créer mon compte sur Kasa
          </Link>
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '36px 0' }} />

        <h2 style={{ fontSize: 22, marginTop: 0 }}>Frequently Asked Questions (English)</h2>
        {FAQ_ITEMS.map((item) => (
          <section key={item.questionEn}>
            <h3 style={{ fontSize: 16, margin: '20px 0 6px' }}>{item.questionEn}</h3>
            <p>{item.answerEn}</p>
          </section>
        ))}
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
