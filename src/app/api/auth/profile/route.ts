import { NextResponse } from 'next/server';
import { clearSessionCookie, getSession, setSessionCookie, toPublicUser, verifyPassword } from '@/lib/auth';
import { StorageConfigError, deleteUserAndData, getUserByEmail, updateUser } from '@/lib/store';
import { isValidDisplayName } from '@/lib/validate';

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || !isValidDisplayName(body.name)) {
      return NextResponse.json({ error: 'INVALID_NAME' }, { status: 400 });
    }
    const user = await getUserByEmail(session.email);
    if (!user || user.id !== session.uid) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const updated = { ...user, name: body.name.trim(), updatedAt: Date.now() };
    await updateUser(updated);

    const res = NextResponse.json({ user: toPublicUser(updated) });
    setSessionCookie(res, { uid: updated.id, email: updated.email, name: updated.name });
    return res;
  } catch (err) {
    if (err instanceof StorageConfigError) {
      console.error('Profile PATCH storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Profile PATCH error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const body = await request.json().catch(() => null);
    const password = body && typeof body === 'object' && typeof body.password === 'string' ? body.password : '';
    if (!password) {
      return NextResponse.json({ error: 'WRONG_PASSWORD' }, { status: 400 });
    }
    const user = await getUserByEmail(session.email);
    if (!user || user.id !== session.uid) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    if (!verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: 'WRONG_PASSWORD' }, { status: 403 });
    }
    await deleteUserAndData(user);
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    if (err instanceof StorageConfigError) {
      console.error('Profile DELETE storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Profile DELETE error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
