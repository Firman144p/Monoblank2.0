import crypto from 'crypto';
import firebaseConfig from '../firebase-applet-config.json';

const FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID ||
  (firebaseConfig as { projectId?: string }).projectId ||
  'gen-lang-client-0737724481';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return Buffer.from(padded, 'base64');
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(GOOGLE_CERTS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as Record<string, string>;
    const cacheControl = res.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
    const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
    cachedCerts = json;
    certsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
    return cachedCerts;
  } catch (err) {
    if (Object.keys(cachedCerts).length > 0) {
      return cachedCerts;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export type AuthVerifyResult =
  | { ok: true; uid: string; email?: string }
  | { ok: false; status: number; error: string };

export async function verifyFirebaseBearerToken(
  authorizationHeader: string | null | undefined
): Promise<AuthVerifyResult> {
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Autentikasi diperlukan. Silakan masuk dengan akun Google terlebih dahulu.',
    };
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) {
    return { ok: false, status: 401, error: 'Token autentikasi tidak valid.' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: 'Format token autentikasi tidak valid.' };
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  };

  try {
    header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8'));
    payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8'));
  } catch {
    return { ok: false, status: 401, error: 'Token autentikasi rusak.' };
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return { ok: false, status: 401, error: 'Algoritma atau key ID token tidak didukung.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300)
  ) {
    return { ok: false, status: 401, error: 'Sesi login tidak valid atau telah kedaluwarsa.' };
  }

  if (payload.email_verified !== true) {
    return { ok: false, status: 403, error: 'Email akun Google harus terverifikasi.' };
  }

  try {
    const certs = await getFirebasePublicCerts();
    const pem = certs[header.kid];
    if (!pem) {
      return { ok: false, status: 401, error: 'Kunci verifikasi token tidak ditemukan.' };
    }

    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signature = base64UrlToBuffer(signatureB64);
    const verified = crypto.verify('RSA-SHA256', signingInput, pem, signature);
    if (!verified) {
      return { ok: false, status: 401, error: 'Tanda tangan token autentikasi tidak valid.' };
    }

    return { ok: true, uid: payload.sub, email: payload.email };
  } catch {
    return { ok: false, status: 503, error: 'Gagal memverifikasi sesi autentikasi ke Google.' };
  }
}

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
}

export function checkSlidingRateLimit(
  key: string,
  limit = 20,
  windowMs = 5 * 60 * 1000
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = rateBuckets.get(key);
  const recent = existing ? existing.timestamps.filter((t) => t > cutoff) : [];

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, { timestamps: recent });
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSec,
    };
  }

  recent.push(now);
  rateBuckets.set(key, { timestamps: recent });

  // Opportunistic cleanup to keep map bounded
  if (rateBuckets.size > 2000) {
    for (const [k, bucket] of rateBuckets.entries()) {
      if (bucket.timestamps.every((t) => t <= cutoff)) {
        rateBuckets.delete(k);
      }
    }
  }

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSec: 0,
  };
}

export function getRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
  };
  if (!result.allowed) {
    headers['Retry-After'] = String(result.retryAfterSec);
  }
  return headers;
}

export function isAllowedOrigin(
  originHeader: string | null | undefined,
  hostHeader: string | null | undefined
): boolean {
  if (!originHeader) return true;
  try {
    const originUrl = new URL(originHeader);
    if (hostHeader && originUrl.host === hostHeader) {
      return true;
    }
    const allowedHosts = new Set([
      'monoblank20.netlify.app',
      'localhost:3000',
      '127.0.0.1:3000',
    ]);
    if (allowedHosts.has(originUrl.host)) {
      return true;
    }
    if (
      originUrl.protocol === 'https:' &&
      (originUrl.hostname.endsWith('.run.app') || originUrl.hostname.endsWith('.netlify.app'))
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function extractClientIp(headers: Record<string, string | string[] | undefined>, fallbackIp?: string): string {
  const nfIp = headers['x-nf-client-connection-ip'];
  if (typeof nfIp === 'string' && nfIp.trim()) return nfIp.trim();
  const xff = headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return fallbackIp || 'unknown';
}
