import type { Metadata } from 'next';
import Link from 'next/link';
import { KasaMark } from '@/lib/icons';

export const metadata: Metadata = {
  title: 'Page introuvable (404)',
  description: 'La page demandée est introuvable sur Kasa.',
  robots: {
    index: false,
    follow: false
  }
};

export default function NotFound() {
  const year = new Date().getFullYear();

  return (
    <div className="auth-page">
      <header className="auth-header">
        <div className="auth-header-inner">
          <Link href="/" className="brand-link">
            <KasaMark size={26} />
            <span>Kasa</span>
          </Link>
          <Link href="/" className="btn btn-sm">Retour à Kasa</Link>
        </div>
      </header>

      <main className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <section className="card card-pad" style={{ maxWidth: 420, width: '100%', textAlign: 'center' }}>
          <div className="small muted tabular">404</div>
          <h1 style={{ fontSize: 22, margin: '8px 0 10px' }}>Page introuvable</h1>
          <p className="muted small" style={{ margin: '0 0 20px' }}>
            Cette page n’existe pas ou a été déplacée. This page could not be found.
          </p>
          <Link href="/" className="btn btn-primary btn-sm">
            Retour à Kasa
          </Link>
        </section>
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
