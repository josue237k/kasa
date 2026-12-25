import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { hashPassword, setSessionCookie, toPublicUser } from '@/lib/auth';
import { createEmptyLedger } from '@/lib/defaults';
import { EmailExistsError, StorageConfigError, createUser, saveLedger } from '@/lib/store';
import type { Lang, UserRecord } from '@/lib/types';
import { isValidDisplayName, isValidEmail, isValidPassword, normalizeEmail } from '@/lib/validate';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 });
    }
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = normalizeEmail(body.email);
    const password = body.password;
    const lang: Lang = body.lang === 'en' ? 'en' : 'fr';

    if (!isValidDisplayName(name)) {
      return NextResponse.json({ error: 'INVALID_NAME' }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'INVALID_EMAIL' }, { status: 400 });
    }
    if (!isValidPassword(password)) {
      return NextResponse.json({ error: 'WEAK_PASSWORD' }, { status: 400 });
    }

    const now = Date.now();
    const user: UserRecord = {
      id: `u_${crypto.randomUUID()}`,
      email,
      name,
      passwordHash: hashPassword(password),
      createdAt: now,
      updatedAt: now
    };

    await createUser(user);
    const ledger = createEmptyLedger(lang);
    await saveLedger(user.id, ledger);

    const publicUser = toPublicUser(user);
    const res = NextResponse.json({ user: publicUser, ledger }, { status: 201 });
    setSessionCookie(res, { uid: user.id, email: user.email, name: user.name });
    return res;
  } catch (err) {
    if (err instanceof EmailExistsError) {
      return NextResponse.json({ error: 'EMAIL_EXISTS' }, { status: 409 });
    }
    if (err instanceof StorageConfigError) {
      console.error('Register storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Register error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
