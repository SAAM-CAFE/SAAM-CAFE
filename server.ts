import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { webhookRouter } from './src/server/routes/webhookRoutes.ts';
import { publicRouter } from './src/server/routes/publicRoutes.ts';
import { adminRouter } from './src/server/routes/adminRoutes.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);

  // Security headers compatible with iframe embedding
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // 1. Mount Razorpay Webhook with raw body parser BEFORE express.json()
  app.use(
    '/api/webhooks',
    express.raw({ type: 'application/json', limit: '1mb' }),
    webhookRouter
  );

  // 2. Standard JSON parser for all remaining API routes
  app.use(express.json({ limit: '2mb' }));

  // 3. Serve uploaded menu food images safely
  const uploadsDir = path.resolve(process.cwd(), 'uploads', 'menu');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads/menu', express.static(uploadsDir, { maxAge: '7d' }));

  // 4. Mount Public & Admin API routes
  app.use('/api', publicRouter);
  app.use('/api/admin', adminRouter);

  // API 404 handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // 5. Frontend Vite middleware (dev) or static dist bundle (prod)
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAAM CAFE full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal error starting server:', err);
  process.exit(1);
});
