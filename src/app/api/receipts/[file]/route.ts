import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { StorageConfigError, getReceipt } from '@/lib/store';
import { isSafeReceiptFilename } from '@/lib/validate';

export async function GET(
  request: Request,
  context: { params: Promise<{ file: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const { file } = await context.params;
    if (!isSafeReceiptFilename(file)) {
      return NextResponse.json({ error: 'INVALID_FILE' }, { status: 400 });
    }
    const result = await getReceipt(
      session.uid,
      file,
      request.headers.get('if-none-match') ?? undefined
    );
    if (!result) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }
    if (result.statusCode === 304) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: result.etag,
          'Cache-Control': 'private, max-age=3600'
        }
      });
    }
    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        'Content-Type': result.contentType,
        'X-Content-Type-Options': 'nosniff',
        ETag: result.etag,
        'Cache-Control': 'private, max-age=3600'
      }
    });
  } catch (err) {
    if (err instanceof StorageConfigError) {
      console.error('Receipt GET storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Receipt GET error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
