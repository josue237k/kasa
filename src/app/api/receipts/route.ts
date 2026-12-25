import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { StorageConfigError, putReceipt } from '@/lib/store';
import { MAX_RECEIPT_BYTES } from '@/lib/validate';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'MISSING_FILE' }, { status: 400 });
    }
    const ext = MIME_TO_EXT[file.type.toLowerCase()];
    if (!ext) {
      return NextResponse.json({ error: 'INVALID_IMAGE_TYPE' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
      return NextResponse.json({ error: 'IMAGE_TOO_LARGE' }, { status: 413 });
    }

    const fileName = `${crypto.randomUUID().replace(/-/g, '')}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await putReceipt(session.uid, fileName, buffer, file.type);

    return NextResponse.json(
      {
        url: `/api/receipts/${fileName}`,
        name: (file.name || `receipt.${ext}`).slice(0, 120)
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof StorageConfigError) {
      console.error('Receipt upload storage error:', err);
      return NextResponse.json({ error: 'STORAGE_NOT_CONFIGURED' }, { status: 503 });
    }
    console.error('Receipt upload error:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
