import { NextResponse } from 'next/server';
import { setSessionCookie, toPublicUser, verifyPassword } from '@/lib/auth';
import { StorageConfigError, getOrCreateLedger, getUserByEmail } from '@/lib/store';
import { normalizeEmail } from '@/lib/validate';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 });
    }
    const email = normalizeEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }

    const user = await getUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }

    const ledger = await getOrCreateLedger(user.id, 'fr');
    const res = NextResponse.json({ user: toPublicUser(user), ledger }, { status: 200 });
    setSessionCookie(res, { uid: user.id, email: user.email, name: user.name });
    return res;
  } catch (err) {
    if (err instanceof StorageConfigError) {
      console.error('Login storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Login error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
