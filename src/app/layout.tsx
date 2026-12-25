import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap'
});

export const metadata: Metadata = {
  title: {
    default: 'Kasa',
    template: '%s | Kasa'
  },
  description: 'Suivi personnel de vos comptes, dépenses, budgets et objectifs en FCFA (XAF), avec compte privé synchronisé.',
  manifest: '/manifest.json',
  applicationName: 'Kasa',
  appleWebApp: {
    capable: true,
    title: 'Kasa',
    statusBarStyle: 'default'
  }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAFAFA' },
    { media: '(prefers-color-scheme: dark)', color: '#0D0F12' }
  ]
};

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('kasa_color_scheme');if(p==='light'||p==='dark'){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute('content',p);document.documentElement.dataset.theme=p;}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={plusJakarta.variable} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
