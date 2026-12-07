import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { getEnvConfig } from './config/env.ts';
import { createSecurityMiddleware, errorHandler } from './middleware/security.ts';
import { createApiRouter } from './routes/api.ts';
import { getStore } from './storage/store.ts';

export async function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  await getStore();

  const { corsMiddleware, helmetMiddleware, apiLimiter, chatLimiter } =
    createSecurityMiddleware();

  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(express.json({ limit: '2mb' }));

  app.use('/api', apiLimiter, createApiRouter(chatLimiter));

  const { isProduction } = getEnvConfig();
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProduction && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.use(errorHandler);
  return app;
}
