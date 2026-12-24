import cors from 'cors';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { connectDatabase } from './server/config/db';
import { env } from './server/config/env';
import { isOriginAllowed } from './server/middleware/csrf';
import { errorHandler } from './server/middleware/errorHandler';
import apiRoutes from './server/routes/index';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    cors({
      origin(origin, callback) {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Requested-With'],
    })
  );

  // Basic security response headers (no X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '0');
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  // REST API routes
  app.use('/api', apiRoutes);

  // Unknown API route handler
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}

async function startServer() {
  if (env.IS_PRODUCTION && !env.HAS_CUSTOM_JWT_SECRET) {
    console.warn(
      '[SpendWise] Warning: JWT_SECRET is not set. Sessions will reset whenever the server restarts. Configure JWT_SECRET in your production environment.'
    );
  }
  await connectDatabase();
  const app = createApp();

  if (!env.IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(indexHtml);
      });
      console.log(`[SpendWise] Serving production frontend from ${distDir}`);
    } else {
      console.error(
        `[SpendWise] Missing production build at ${indexHtml}. Run "npm run build" before starting.`
      );
    }
  }

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(
      `[SpendWise] Server running on http://localhost:${env.PORT} (${env.IS_PRODUCTION ? 'production' : 'development'})`
    );
  });
}

// Only start HTTP server when executed directly (allows tests to import createApp)
const isEntrypoint =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('[SpendWise] Fatal startup error:', err);
    process.exit(1);
  });
}
