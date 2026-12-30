import crypto from 'node:crypto';
import { getEnv } from '../env.js';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

let cachedToken: { token: string; expiresAt: number } | null = null;

export interface DrivePdfEntry {
  driveFileId: string;
  title: string;
  folderName: string;
  courseSlug: string;
}

export function isDriveNotesConfigured(): boolean {
  const env = getEnv();
  return Boolean(
    env.GOOGLE_DRIVE_NOTES_FOLDER_ID &&
      env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
      env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
  );
}

function slugifyFolder(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'general';
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function normalizePrivateKey(raw: string): string {
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }
  key = key.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r/g, '');
  const beginMarker = '-----BEGIN PRIVATE KEY-----';
  const endMarker = '-----END PRIVATE KEY-----';
  if (key.includes(beginMarker) && key.includes(endMarker)) {
    const body = key
      .slice(key.indexOf(beginMarker) + beginMarker.length, key.indexOf(endMarker))
      .replace(/\s+/g, '');
    const wrapped = body.match(/.{1,64}/g)?.join('\n') ?? body;
    return `${beginMarker}\n${wrapped}\n${endMarker}\n`;
  }
  return key;
}

async function getServiceAccountToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }

  const env = getEnv();
  if (!env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) {
    throw new Error('Google Service Account credentials are not configured');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      scope: 'https://www.googleapis.com/auth/drive',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const privateKey = crypto.createPrivateKey({
    key: normalizePrivateKey(env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY),
    format: 'pem',
  });
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = base64Url(signer.sign(privateKey));
  const assertion = `${header}.${claim}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`Google OAuth token exchange failed (${res.status})`);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('Google OAuth token missing access_token');
  }

  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

async function driveJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await getServiceAccountToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, {
    ...init,
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Google Drive request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

interface DriveFileListResponse {
  files?: Array<{
    id?: string;
    name?: string;
    mimeType?: string;
    parents?: string[];
  }>;
}

async function listFolderChildren(
  folderId: string,
  mimeType: string
): Promise<Array<{ id: string; name: string }>> {
  const q = `'${folderId}' in parents and mimeType='${mimeType}' and trashed=false`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`;
  const data = await driveJson<DriveFileListResponse>(url);
  return (data.files ?? [])
    .filter((f): f is { id: string; name: string } => Boolean(f.id && f.name))
    .map((f) => ({ id: f.id, name: f.name }));
}

export async function listDriveCoursePdfs(): Promise<DrivePdfEntry[]> {
  const env = getEnv();
  const rootId = env.GOOGLE_DRIVE_NOTES_FOLDER_ID;
  if (!rootId) return [];

  const [rootPdfs, subfolders] = await Promise.all([
    listFolderChildren(rootId, 'application/pdf'),
    listFolderChildren(rootId, 'application/vnd.google-apps.folder'),
  ]);

  const entries: DrivePdfEntry[] = rootPdfs.map((f) => ({
    driveFileId: f.id,
    title: f.name.replace(/\.pdf$/i, ''),
    folderName: 'General',
    courseSlug: 'general',
  }));

  const subResults = await Promise.all(
    subfolders.map(async (sub) => {
      const pdfs = await listFolderChildren(sub.id, 'application/pdf');
      const slug = slugifyFolder(sub.name);
      return pdfs.map((f) => ({
        driveFileId: f.id,
        title: f.name.replace(/\.pdf$/i, ''),
        folderName: sub.name,
        courseSlug: slug,
      }));
    })
  );

  for (const list of subResults) {
    entries.push(...list);
  }
  return entries;
}

export async function verifyFileInNotesFolder(driveFileId: string): Promise<boolean> {
  const env = getEnv();
  const rootId = env.GOOGLE_DRIVE_NOTES_FOLDER_ID;
  if (!rootId || !/^[a-zA-Z0-9_-]{8,128}$/.test(driveFileId)) return false;

  const meta = await driveJson<{
    id?: string;
    mimeType?: string;
    trashed?: boolean;
    parents?: string[];
  }>(
    `${DRIVE_API}/files/${encodeURIComponent(driveFileId)}?fields=id,mimeType,trashed,parents&supportsAllDrives=true`
  );

  if (meta.trashed || meta.mimeType !== 'application/pdf' || !meta.parents?.length) {
    return false;
  }
  if (meta.parents.includes(rootId)) return true;

  for (const parentId of meta.parents) {
    const parentMeta = await driveJson<{ parents?: string[]; trashed?: boolean }>(
      `${DRIVE_API}/files/${encodeURIComponent(parentId)}?fields=parents,trashed&supportsAllDrives=true`
    );
    if (!parentMeta.trashed && parentMeta.parents?.includes(rootId)) {
      return true;
    }
  }
  return false;
}

export async function downloadDrivePdf(driveFileId: string): Promise<Uint8Array> {
  const token = await getServiceAccountToken();
  const res = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(driveFileId)}?alt=media&supportsAllDrives=true`,
    {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch PDF from Drive (${res.status})`);
  }
  const lenHeader = Number(res.headers.get('content-length') || 0);
  if (lenHeader > MAX_PDF_BYTES) {
    throw new Error('PDF exceeds maximum supported size');
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_PDF_BYTES) {
    throw new Error('PDF exceeds maximum supported size');
  }
  return new Uint8Array(buf);
}

async function ensureCourseSubfolder(folderName: string): Promise<string> {
  const env = getEnv();
  const rootId = env.GOOGLE_DRIVE_NOTES_FOLDER_ID;
  if (!rootId) throw new Error('GOOGLE_DRIVE_NOTES_FOLDER_ID is not configured');

  const safeFolderName = folderName.trim().slice(0, 100) || 'General';
  const existing = await listFolderChildren(rootId, 'application/vnd.google-apps.folder');
  const match = existing.find(
    (f) =>
      f.name.toLowerCase() === safeFolderName.toLowerCase() ||
      slugifyFolder(f.name) === slugifyFolder(safeFolderName)
  );
  if (match) return match.id;

  const created = await driveJson<{ id?: string }>(
    `${DRIVE_API}/files?supportsAllDrives=true`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: safeFolderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [rootId],
      }),
    }
  );
  if (!created.id) throw new Error('Failed to create Drive folder');
  return created.id;
}

export async function uploadPdfToCourseFolder(params: {
  folderName: string;
  fileName: string;
  pdfBytes: Buffer;
}): Promise<{ driveFileId: string }> {
  const token = await getServiceAccountToken();
  const parentId = await ensureCourseSubfolder(params.folderName);
  const safeName = params.fileName.replace(/[^\w.\- ()]/g, '').trim() || 'notes.pdf';
  const finalName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;

  const boundary = `mws_boundary_${crypto.randomBytes(8).toString('hex')}`;
  const metadataPart = JSON.stringify({
    name: finalName,
    parents: [parentId],
    mimeType: 'application/pdf',
  });

  const head = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`,
    'utf8'
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  const body = Buffer.concat([head, params.pdfBytes, tail]);

  const res = await fetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&supportsAllDrives=true&fields=id`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
      signal: AbortSignal.timeout(30_000),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive PDF upload failed (${res.status})${errText ? `: ${errText.slice(0, 300)}` : ''}`);
  }
  const json = (await res.json()) as { id?: string };
  if (!json.id) throw new Error('Drive upload did not return file ID');
  return { driveFileId: json.id };
}

export async function deleteDrivePdf(driveFileId: string): Promise<void> {
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(driveFileId)) return;
  const inFolder = await verifyFileInNotesFolder(driveFileId);
  if (!inFolder) return;

  const token = await getServiceAccountToken();
  const res = await fetch(
    `${DRIVE_API}/files/${encodeURIComponent(driveFileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    }
  );
  if (!res.ok && res.status !== 404) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive PDF delete failed (${res.status})${errText ? `: ${errText.slice(0, 200)}` : ''}`);
  }
}
