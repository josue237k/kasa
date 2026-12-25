import { NextResponse } from 'next/server';
import { getSession, toPublicUser } from '@/lib/auth';
import { StorageConfigError, getOrCreateLedger, getUserByEmail } from '@/lib/store';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const user = await getUserByEmail(session.email);
    if (!user || user.id !== session.uid) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const ledger = await getOrCreateLedger(user.id, 'fr');
    return NextResponse.json(
      { user: toPublicUser(user), ledger },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    if (err instanceof StorageConfigError) {
      console.error('Me storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Auth me error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
