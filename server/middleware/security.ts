import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { getEnvConfig } from '../config/env.ts';

export function createSecurityMiddleware() {
  const { corsOrigins, appUrl, rateLimitMax } = getEnvConfig();

  const corsMiddleware = cors((req, callback) => {
    const origin = req.headers.origin;
    if (!origin) {
      callback(null, { origin: true });
      return;
    }

    const allowed = new Set<string>(corsOrigins);
    if (appUrl && appUrl !== 'MY_APP_URL') {
      try {
        allowed.add(new URL(appUrl).origin);
      } catch {
        // Ignore placeholder APP_URL
      }
    }

    try {
      const parsed = new URL(origin);
      const isLocal =
        parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';

      const forwardedHostHeader = req.headers['x-forwarded-host'];
      const forwardedHost = Array.isArray(forwardedHostHeader)
        ? forwardedHostHeader[0]
        : forwardedHostHeader?.split(',')[0]?.trim();
      const requestHost = forwardedHost || req.headers.host;
      const isSameHost = Boolean(
        requestHost &&
          (parsed.host === requestHost ||
            parsed.hostname === requestHost.split(':')[0]),
      );

      if (isLocal || isSameHost || allowed.has(origin)) {
        callback(null, {
          origin: true,
          methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'X-Requested-With'],
        });
        return;
      }
    } catch {
      callback(new Error('Invalid CORS origin'));
      return;
    }

    callback(new Error('Not allowed by CORS'));
  });

  const helmetMiddleware = helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    frameguard: false,
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: rateLimitMax * 3,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Too many requests. Please slow down and try again shortly.',
    },
  });

  const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: rateLimitMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error:
        'Rate limit reached for Gemini requests. Please wait a minute before sending more prompts.',
    },
  });

  return {
    corsMiddleware,
    helmetMiddleware,
    apiLimiter,
    chatLimiter,
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (res.headersSent) {
    return;
  }

  if (
    err &&
    typeof err === 'object' &&
    'code' in err &&
    err.code === 'LIMIT_FILE_SIZE'
  ) {
    res.status(413).json({
      error: 'File is too large. Maximum allowed upload size is 5 MB.',
    });
    return;
  }

  const status =
    err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
      ? err.status
      : 500;

  let message =
    err instanceof Error ? err.message : 'An unexpected server error occurred.';

  if (status >= 500 && !message.includes('CORS')) {
    message = 'Internal server error. Please try again shortly.';
  }

  res.status(status).json({ error: message });
}
