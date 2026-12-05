import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleAssistantChat,
  handleDailyBriefing,
  handleHealth,
  handleTextToAction,
  ServiceResult,
} from './server/geminiService';
import {
  checkSlidingRateLimit,
  extractClientIp,
  getRateLimitHeaders,
  isAllowedOrigin,
  verifyFirebaseBearerToken,
} from './server/security';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Global security headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' https://apis.google.com https://www.gstatic.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com data:",
          "img-src 'self' data: blob: https://*.googleusercontent.com",
          "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com wss://*.firebaseio.com",
          "frame-src 'self' https://gen-lang-client-0737724481.firebaseapp.com https://accounts.google.com",
          "worker-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "frame-ancestors 'self'",
        ].join('; ')
      );
    }
    next();
  });

  // Ensure API responses are never cached by browsers, proxies, or service workers
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  // Return structured JSON on malformed JSON or oversized bodies
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.parse.failed') {
        res.status(400).json({ error: 'Format payload JSON tidak valid.' });
        return;
      }
      if (errType === 'entity.too.large') {
        res.status(413).json({ error: 'Ukuran payload melebihi batas maksimum (1 MB).' });
        return;
      }
    }
    if (err) {
      res.status(500).json({ error: 'Terjadi kesalahan internal server.' });
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const result = handleHealth();
    res.status(result.status).json(result.body);
  });

  // Protect all Gemini AI routes with Origin check, IP rate limit, Firebase Auth token verification, and per-UID rate limit
  async function handleProtectedGemini(
    req: Request,
    res: Response,
    handler: (body: unknown) => Promise<ServiceResult>
  ) {
    if (!isAllowedOrigin(req.headers.origin, req.headers.host)) {
      res.status(403).json({ error: 'Origin permintaan tidak diizinkan.' });
      return;
    }

    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    const ipLimit = checkSlidingRateLimit(`ip:${clientIp}`, 30, 5 * 60 * 1000);
    for (const [k, v] of Object.entries(getRateLimitHeaders(ipLimit))) {
      res.setHeader(k, v);
    }
    if (!ipLimit.allowed) {
      res.status(429).json({
        error: `Terlalu banyak permintaan dari alamat IP ini. Coba lagi dalam ${ipLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const authResult = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return;
    }

    const uidLimit = checkSlidingRateLimit(`uid:${authResult.uid}`, 20, 5 * 60 * 1000);
    for (const [k, v] of Object.entries(getRateLimitHeaders(uidLimit))) {
      res.setHeader(k, v);
    }
    if (!uidLimit.allowed) {
      res.status(429).json({
        error: `Batas pemakaian Asisten AI tercapai sementara. Coba lagi dalam ${uidLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const result = await handler(req.body);
    res.status(result.status).json(result.body);
  }

  app.post('/api/gemini/briefing', async (req: Request, res: Response) => {
    await handleProtectedGemini(req, res, handleDailyBriefing);
  });

  app.post('/api/gemini/text-to-action', async (req: Request, res: Response) => {
    await handleProtectedGemini(req, res, handleTextToAction);
  });

  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    await handleProtectedGemini(req, res, handleAssistantChat);
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MonoDesk server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MonoDesk server:', err);
  process.exit(1);
});
