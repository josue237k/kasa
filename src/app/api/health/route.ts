import { NextResponse } from 'next/server';
import { isBlobStorageActive } from '@/lib/store';

export async function GET() {
  try {
    return NextResponse.json(
      { ok: true, storage: isBlobStorageActive() ? 'vercel-blob' : 'local-memory' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Health check failed:', err);
    return NextResponse.json({ ok: false, error: 'HEALTH_FAILED' }, { status: 500 });
  }
}
