import { getSession, toPublicUser } from '@/lib/auth';
import { buildHomeJsonLd } from '@/lib/seo';
import { getOrCreateLedger, getUserByEmail } from '@/lib/store';
import AuthScreen from '@/components/AuthScreen';
import KasaApp from '@/components/KasaApp';

export const dynamic = 'force-dynamic';

function UnauthenticatedHome() {
  const jsonLd = buildHomeJsonLd();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <AuthScreen />
    </>
  );
}

export default async function HomePage() {
  const session = await getSession();
  if (!session) {
    return <UnauthenticatedHome />;
  }

  try {
    const user = await getUserByEmail(session.email);
    if (!user || user.id !== session.uid) {
      return <UnauthenticatedHome />;
    }
    const ledger = await getOrCreateLedger(user.id, 'fr');
    return <KasaApp initialUser={toPublicUser(user)} initialLedger={ledger} />;
  } catch (err) {
    console.error('Home page session load error:', err);
    return <UnauthenticatedHome />;
  }
}
