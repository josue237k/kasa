import { getSession, toPublicUser } from '@/lib/auth';
import { getOrCreateLedger, getUserByEmail } from '@/lib/store';
import AuthScreen from '@/components/AuthScreen';
import KasaApp from '@/components/KasaApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getSession();
  if (!session) {
    return <AuthScreen />;
  }

  try {
    const user = await getUserByEmail(session.email);
    if (!user || user.id !== session.uid) {
      return <AuthScreen />;
    }
    const ledger = await getOrCreateLedger(user.id, 'fr');
    return <KasaApp initialUser={toPublicUser(user)} initialLedger={ledger} />;
  } catch (err) {
    console.error('Home page session load error:', err);
    return <AuthScreen />;
  }
}
