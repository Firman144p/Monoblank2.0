import {
  handleAssistantChat,
  handleDailyBriefing,
  handleHealth,
  handleTextToAction,
  ServiceResult,
} from '../../server/geminiService';
import {
  checkSlidingRateLimit,
  getRateLimitHeaders,
  isAllowedOrigin,
  verifyFirebaseBearerToken,
} from '../../server/security';

const BASE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

const MAX_BODY_BYTES = 1024 * 1024;

function jsonResponse(result: ServiceResult, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: {
      ...BASE_HEADERS,
      ...(extraHeaders || {}),
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');

  if (req.method === 'OPTIONS') {
    if (!isAllowedOrigin(origin, host)) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, {
      status: 204,
      headers: origin
        ? {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept',
            Vary: 'Origin',
          }
        : undefined,
    });
  }

  const url = new URL(req.url);
  const route = url.pathname
    .replace(/^\/\.netlify\/functions\/api/, '')
    .replace(/^\/api/, '') || '/';

  if (req.method === 'GET' && route === '/health') {
    return jsonResponse(handleHealth());
  }

  if (req.method !== 'POST') {
    return jsonResponse({ status: 405, body: { error: 'Metode HTTP tidak diizinkan.' } });
  }

  if (!isAllowedOrigin(origin, host)) {
    return jsonResponse({ status: 403, body: { error: 'Origin permintaan tidak diizinkan.' } });
  }

  const clientIp =
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown';
  const ipLimit = checkSlidingRateLimit(`ip:${clientIp}`, 30, 5 * 60 * 1000);
  if (!ipLimit.allowed) {
    return jsonResponse(
      {
        status: 429,
        body: {
          error: `Terlalu banyak permintaan dari alamat IP ini. Coba lagi dalam ${ipLimit.retryAfterSec} detik.`,
        },
      },
      getRateLimitHeaders(ipLimit)
    );
  }

  const authResult = await verifyFirebaseBearerToken(req.headers.get('authorization'));
  if (!authResult.ok) {
    return jsonResponse(
      { status: authResult.status, body: { error: authResult.error } },
      getRateLimitHeaders(ipLimit)
    );
  }

  const uidLimit = checkSlidingRateLimit(`uid:${authResult.uid}`, 20, 5 * 60 * 1000);
  const rateHeaders = getRateLimitHeaders(uidLimit);
  if (!uidLimit.allowed) {
    return jsonResponse(
      {
        status: 429,
        body: {
          error: `Batas pemakaian Asisten AI tercapai sementara. Coba lagi dalam ${uidLimit.retryAfterSec} detik.`,
        },
      },
      rateHeaders
    );
  }

  let payload: unknown;
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      return jsonResponse(
        { status: 413, body: { error: 'Ukuran payload melebihi batas maksimum (1 MB).' } },
        rateHeaders
      );
    }
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    return jsonResponse(
      { status: 400, body: { error: 'Format payload JSON tidak valid.' } },
      rateHeaders
    );
  }

  if (route === '/gemini/briefing') {
    return jsonResponse(await handleDailyBriefing(payload), rateHeaders);
  }

  if (route === '/gemini/text-to-action') {
    return jsonResponse(await handleTextToAction(payload), rateHeaders);
  }

  if (route === '/gemini/chat') {
    return jsonResponse(await handleAssistantChat(payload), rateHeaders);
  }

  return jsonResponse(
    { status: 404, body: { error: `Endpoint API tidak ditemukan: ${route}` } },
    rateHeaders
  );
}
