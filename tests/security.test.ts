import assert from 'node:assert/strict';
import {
  checkSlidingRateLimit,
  isAllowedOrigin,
  verifyFirebaseBearerToken,
} from '../server/security';
import {
  handleAssistantChat,
  handleDailyBriefing,
  handleTextToAction,
} from '../server/geminiService';
import { sanitizeMimeHeaderValue } from '../src/services/googleWorkspace';
import { clampPayloadForCollection } from '../src/services/syncEngine';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

async function runUnitChecks() {
  // 1. Firebase token verifier rejects missing, malformed, unsigned, and forged tokens
  const missing = await verifyFirebaseBearerToken(undefined);
  assert.equal(missing.ok, false);
  assert.equal(missing.status, 401);

  const malformed = await verifyFirebaseBearerToken('Bearer not-a-jwt');
  assert.equal(malformed.ok, false);
  assert.equal(malformed.status, 401);

  const fakeHeader = Buffer.from(JSON.stringify({ alg: 'none', kid: 'abc' })).toString('base64url');
  const fakePayload = Buffer.from(
    JSON.stringify({
      aud: 'gen-lang-client-0737724481',
      iss: 'https://securetoken.google.com/gen-lang-client-0737724481',
      sub: 'attacker',
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
      email_verified: true,
    })
  ).toString('base64url');
  const algNone = await verifyFirebaseBearerToken(`Bearer ${fakeHeader}.${fakePayload}.sig`);
  assert.equal(algNone.ok, false);
  assert.equal(algNone.status, 401);

  // 2. Origin allowlist
  assert.equal(isAllowedOrigin('https://monoblank20.netlify.app', 'monoblank20.netlify.app'), true);
  assert.equal(isAllowedOrigin('http://127.0.0.1:3000', '127.0.0.1:3000'), true);
  assert.equal(isAllowedOrigin('https://evil.example.com', 'monoblank20.netlify.app'), false);

  // 3. Sliding-window rate limiter enforces limit and sets retryAfterSec
  const testKey = `test:rl:${Date.now()}`;
  for (let i = 0; i < 3; i++) {
    const r = checkSlidingRateLimit(testKey, 3, 60_000);
    assert.equal(r.allowed, true);
  }
  const blocked = checkSlidingRateLimit(testKey, 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSec >= 1);

  // 4. Server input validation & payload caps (no Gemini API call triggered on 400)
  const badMode = await handleAssistantChat({
    message: 'Halo',
    mode: 'system_override',
  });
  assert.equal(badMode.status, 400);

  const badHistory = await handleAssistantChat({
    message: 'Halo',
    mode: 'chat',
    history: 'not-an-array',
  });
  assert.equal(badHistory.status, 400);

  const oversizedText = await handleTextToAction({
    rawText: 'a'.repeat(4001),
  });
  assert.equal(oversizedText.status, 400);

  const oversizedContext = await handleDailyBriefing({
    todayDate: '2026-11-24',
    context: { blob: 'x'.repeat(20_000) },
  });
  assert.equal(oversizedContext.status, 400);

  // 5. Gmail MIME header injection sanitization
  const dirtySubject = "Re: Meeting\r\nBcc: attacker@evil.com\nX-Test: 1";
  const cleanSubject = sanitizeMimeHeaderValue(dirtySubject);
  assert.equal(/[\r\n]/.test(cleanSubject), false);

  // 6. Client Firestore payload clamping
  const clampedTx = clampPayloadForCollection(
    'transactions',
    'u1',
    't1',
    { type: 'crypto', amount: -5000, category: 'c'.repeat(200), date: 'bad' },
    true
  );
  assert.equal(clampedTx.type, 'expense');
  assert.equal(clampedTx.amount, 1);
  assert.equal(String(clampedTx.category).length, 60);

  console.log('[PASS] Unit security regression checks');
}

async function runLiveHttpChecks() {
  // 1. Health & Security headers
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.headers.get('x-powered-by'), null);
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

  // 2. Unauthenticated request to Gemini endpoint MUST return 401
  const unauthRes = await fetch(`${BASE_URL}/api/gemini/text-to-action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rawText: 'Jadwal rapat besok jam 10' }),
  });
  assert.equal(unauthRes.status, 401);
  assert.ok(unauthRes.headers.get('x-ratelimit-limit'));

  // 3. Disallowed Origin MUST return 403
  const badOriginRes = await fetch(`${BASE_URL}/api/gemini/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://evil.example.com',
    },
    body: JSON.stringify({ message: 'hi' }),
  });
  assert.equal(badOriginRes.status, 403);

  // 4. Oversized payload >1MB MUST return 413 JSON (not HTML Express stack trace)
  const bigBody = JSON.stringify({ message: 'a'.repeat(1_100_000) });
  const bigRes = await fetch(`${BASE_URL}/api/gemini/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bigBody,
  });
  assert.equal(bigRes.status, 413);
  const bigCt = bigRes.headers.get('content-type') || '';
  assert.ok(bigCt.includes('application/json'));
  const bigJson = (await bigRes.json()) as { error?: string };
  assert.ok(typeof bigJson.error === 'string' && bigJson.error.length > 0);

  // 5. Malformed JSON MUST return 400 JSON
  const badJsonRes = await fetch(`${BASE_URL}/api/gemini/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad json',
  });
  assert.equal(badJsonRes.status, 400);

  console.log('[PASS] Live HTTP security regression checks against', BASE_URL);
}

async function main() {
  await runUnitChecks();
  await runLiveHttpChecks();
}

main().catch((err) => {
  console.error('[FAIL] Security regression suite:', err);
  process.exit(1);
});
