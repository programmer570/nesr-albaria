import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));

app.use(express.json({ limit: '2mb' }));

// Basic security headers (without blocking iframe preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Redirect from legacy _redirects
app.get('/nasr-albaria.apk', (_req, res) => {
  res.redirect(302, 'https://play.google.com/store/apps/details?id=com.nasralbaria.store');
});

// Expose existing media folders and root images directly so no duplication is needed
const MEDIA_FILES = new Set([
  'logo.webp',
  'store-design.webp',
  'store-design-960.webp',
  'store-logo.jpg',
  'apple-touch-icon.png',
  'favicon-48x48.png',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'manifest.json',
  'sw.js',
  'etisalat.png',
  'fawry.png',
  'fawry-circle.png',
  'orange.png',
  'vodafone.png',
  'we.png',
  'pay-cod.png',
  'pay-instapay.png',
  'pay-vodafone.png',
  'pay-wallet.jpg',
  'svc-calls.png',
  'svc-net.png',
  'svc-wepay.png',
  'legacy-index.html',
]);

app.use('/product-images', express.static(path.join(__dirname, 'product-images'), { maxAge: '7d' }));

app.use((req, res, next) => {
  const cleanName = req.path.replace(/^\/+/, '');
  if (MEDIA_FILES.has(cleanName)) {
    const filePath = path.join(__dirname, cleanName);
    if (fs.existsSync(filePath)) {
      if (cleanName === 'sw.js' || cleanName === 'manifest.json') {
        res.setHeader('Cache-Control', 'no-cache');
      }
      return res.sendFile(filePath);
    }
  }
  next();
});

// Block direct access to internal config/source/SQL directories
app.use((req, res, next) => {
  const reqPath = req.path.toLowerCase();
  if (
    reqPath === '/server.ts' ||
    reqPath === '/server.js' ||
    reqPath === '/package.json' ||
    reqPath === '/package-lock.json' ||
    reqPath.startsWith('/supabase/') ||
    reqPath.startsWith('/sql/') ||
    reqPath.startsWith('/.env') ||
    reqPath.startsWith('/.git')
  ) {
    return res.status(404).end();
  }
  next();
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Nesr Albaria server running at http://${HOST}:${PORT}`);
  });
}

startServer();
