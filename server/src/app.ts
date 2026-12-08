import fs from 'node:fs';
import path from 'node:path';
import express, { type ErrorRequestHandler, type Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { config } from './config';
import type { Store } from './db';
import { attachUser, createAuthRouter } from './auth';

export interface CreateAppOptions {
  staticDir?: string | null;
}

export function createApp(store: Store, options: CreateAppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'same-origin' },
    }),
  );
  app.use(express.json({ limit: '128kb' }));
  app.use(cookieParser());
  app.use(attachUser(store, config));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: Date.now() });
  });

  app.get('/api/state', (req, res) => {
    const viewer = req.user?.id ?? null;
    res.json({
      notes: store.listNotes(viewer),
      me: req.user ?? null,
      world: config.world,
    });
  });

  app.use('/api/auth', createAuthRouter(store, config));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
  });

  const staticDir = options.staticDir === undefined ? config.webDist : options.staticDir;
  if (staticDir && fs.existsSync(path.join(staticDir, 'index.html'))) {
    app.use(
      express.static(staticDir, {
        index: false,
        maxAge: config.isProd ? '1h' : 0,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
        },
      }),
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: '内容过长' } });
      return;
    }
    console.error('[server] unhandled error:', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: '服务器开小差了，请稍后再试' } });
  };
  app.use(errorHandler);

  return app;
}
