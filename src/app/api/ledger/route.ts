import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { StorageConfigError, getOrCreateLedger, saveLedger } from '@/lib/store';
import { sanitizeLedger } from '@/lib/validate';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const ledger = await getOrCreateLedger(session.uid, 'fr');
    return NextResponse.json({ ledger }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof StorageConfigError) {
      console.error('Ledger GET storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Ledger GET error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const body = await request.json().catch(() => null);
    const payload = body && typeof body === 'object' && 'ledger' in body ? (body as { ledger: unknown }).ledger : body;
    const checked = sanitizeLedger(payload);
    if (!checked.ok) {
      return NextResponse.json({ error: checked.error }, { status: 400 });
    }
    await saveLedger(session.uid, checked.ledger);
    return NextResponse.json({ ledger: checked.ledger }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof StorageConfigError) {
      console.error('Ledger PUT storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Ledger PUT error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
