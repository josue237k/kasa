import crypto from 'node:crypto';
import { del, get, list, put, BlobError } from '@vercel/blob';
import type { Ledger, UserRecord } from './types';
import { createEmptyLedger } from './defaults';

export class StorageConfigError extends Error {
  constructor(message = 'STORAGE_NOT_CONFIGURED') {
    super(message);
    this.name = 'StorageConfigError';
  }
}

export class EmailExistsError extends Error {
  constructor() {
    super('EMAIL_EXISTS');
    this.name = 'EmailExistsError';
  }
}

const memBlobs = new Map<string, { body: Buffer; contentType: string; etag: string }>();

function useVercelBlob(): boolean {
  if (process.env.BLOB_READ_WRITE_TOKEN) return true;
  if (process.env.VERCEL === '1') {
    throw new StorageConfigError('BLOB_READ_WRITE_TOKEN is missing on Vercel.');
  }
  return false;
}

export function isBlobStorageActive(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function resetMemoryStore(): void {
  memBlobs.clear();
}

export function emailHash(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

function userKey(email: string): string {
  return `users/by-email/${emailHash(email)}.json`;
}

function ledgerKey(uid: string): string {
  return `ledgers/${uid}.json`;
}

function receiptKey(uid: string, fileName: string): string {
  return `receipts/${uid}/${fileName}`;
}

async function readStreamToString(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(combined);
}

async function readJson<T>(pathname: string): Promise<T | null> {
  if (!useVercelBlob()) {
    const entry = memBlobs.get(pathname);
    if (!entry) return null;
    return JSON.parse(entry.body.toString('utf8')) as T;
  }
  const result = await get(pathname, { access: 'private', useCache: false });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  const text = await readStreamToString(result.stream);
  return JSON.parse(text) as T;
}

async function writeJson(pathname: string, value: unknown, allowOverwrite: boolean): Promise<void> {
  const body = JSON.stringify(value);
  if (!useVercelBlob()) {
    if (!allowOverwrite && memBlobs.has(pathname)) {
      throw new EmailExistsError();
    }
    const buf = Buffer.from(body, 'utf8');
    const etag = crypto.createHash('md5').update(buf).digest('hex');
    memBlobs.set(pathname, { body: buf, contentType: 'application/json', etag });
    return;
  }
  await put(pathname, body, {
    access: 'private',
    allowOverwrite,
    addRandomSuffix: false,
    contentType: 'application/json'
  });
}

async function deleteKey(pathname: string): Promise<void> {
  if (!useVercelBlob()) {
    memBlobs.delete(pathname);
    return;
  }
  await del(pathname);
}

export async function getUserByEmail(email: string): Promise<UserRecord | null> {
  return readJson<UserRecord>(userKey(email));
}

export async function createUser(user: UserRecord): Promise<void> {
  const key = userKey(user.email);
  const existing = await readJson<UserRecord>(key);
  if (existing) throw new EmailExistsError();
  try {
    await writeJson(key, user, false);
  } catch (err) {
    if (err instanceof EmailExistsError) throw err;
    if (err instanceof BlobError && /already exists|precondition|overwrite/i.test(err.message)) {
      throw new EmailExistsError();
    }
    if (err instanceof Error && /already exists/i.test(err.message)) {
      throw new EmailExistsError();
    }
    throw err;
  }
}

export async function updateUser(user: UserRecord): Promise<void> {
  await writeJson(userKey(user.email), user, true);
}

export async function getLedger(uid: string): Promise<Ledger | null> {
  return readJson<Ledger>(ledgerKey(uid));
}

export async function getOrCreateLedger(uid: string, lang: 'fr' | 'en' = 'fr'): Promise<Ledger> {
  const existing = await getLedger(uid);
  if (existing) return existing;
  const fresh = createEmptyLedger(lang);
  await saveLedger(uid, fresh);
  return fresh;
}

export async function saveLedger(uid: string, ledger: Ledger): Promise<void> {
  await writeJson(ledgerKey(uid), ledger, true);
}

export async function deleteUserAndData(user: UserRecord): Promise<void> {
  await deleteKey(userKey(user.email));
  await deleteKey(ledgerKey(user.id));

  const prefix = `receipts/${user.id}/`;
  if (!useVercelBlob()) {
    for (const k of [...memBlobs.keys()]) {
      if (k.startsWith(prefix)) memBlobs.delete(k);
    }
    return;
  }

  try {
    const listed = await list({ prefix });
    if (listed.blobs.length > 0) {
      await del(listed.blobs.map((b) => b.url));
    }
  } catch (err) {
    console.error('Receipt cleanup error during account delete:', err);
  }
}

export async function putReceipt(
  uid: string,
  fileName: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const key = receiptKey(uid, fileName);
  if (!useVercelBlob()) {
    const etag = crypto.createHash('md5').update(buffer).digest('hex');
    memBlobs.set(key, { body: buffer, contentType, etag });
    return;
  }
  await put(key, buffer, {
    access: 'private',
    allowOverwrite: false,
    addRandomSuffix: false,
    contentType
  });
}

export async function getReceipt(
  uid: string,
  fileName: string,
  ifNoneMatch?: string
): Promise<{ statusCode: 200; stream: ReadableStream<Uint8Array>; contentType: string; etag: string } | { statusCode: 304; etag: string } | null> {
  const key = receiptKey(uid, fileName);
  if (!useVercelBlob()) {
    const entry = memBlobs.get(key);
    if (!entry) return null;
    if (ifNoneMatch && ifNoneMatch === entry.etag) {
      return { statusCode: 304, etag: entry.etag };
    }
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(entry.body));
        controller.close();
      }
    });
    return { statusCode: 200, stream, contentType: entry.contentType, etag: entry.etag };
  }

  const res = await get(key, {
    access: 'private',
    ifNoneMatch: ifNoneMatch || undefined
  });
  if (!res) return null;
  if (res.statusCode === 304) {
    return { statusCode: 304, etag: res.blob.etag };
  }
  if (!res.stream) return null;
  return {
    statusCode: 200,
    stream: res.stream,
    contentType: res.blob.contentType || 'application/octet-stream',
    etag: res.blob.etag
  };
}
