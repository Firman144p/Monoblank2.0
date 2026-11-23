import {
  handleAssistantChat,
  handleDailyBriefing,
  handleHealth,
  handleTextToAction,
  ServiceResult,
} from '../../server/geminiService';

const JSON_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

function jsonResponse(result: ServiceResult): Response {
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: JSON_HEADERS,
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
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

  let payload: unknown;
  try {
    const raw = await req.text();
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    return jsonResponse({ status: 400, body: { error: 'Format payload JSON tidak valid.' } });
  }

  if (route === '/gemini/briefing') {
    return jsonResponse(await handleDailyBriefing(payload));
  }

  if (route === '/gemini/text-to-action') {
    return jsonResponse(await handleTextToAction(payload));
  }

  if (route === '/gemini/chat') {
    return jsonResponse(await handleAssistantChat(payload));
  }

  return jsonResponse({ status: 404, body: { error: `Endpoint API tidak ditemukan: ${route}` } });
}
