// Sirve el build de producción como lo hará CloudFront, para las pruebas de punta a punta:
//
// - Los archivos de dist/crm-sanchez/browser, con index.html para cualquier ruta que no sea un
//   archivo (los enlaces directos como /clientes/7).
// - /api/ y /auth/ reenviados a la API (CRM_API_URL), en el mismo origen.
// - Los encabezados de seguridad, leídos del bloque de docs/seguridad.md. Así la prueba usa
//   exactamente la política documentada: si alguien cambia la CSP en la documentación, la prueba
//   la estrena; si la CSP rompe el dashboard, la prueba falla.
//
// Uso: CRM_API_URL=http://localhost:5307 PORT=4400 node scripts/serve-prod.mjs
// Es una herramienta de pruebas, no un servidor para producción.

import { createReadStream, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import headersModule from './documented-headers.cjs';

const { documentedHeaders } = headersModule;

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'dist', 'crm-sanchez', 'browser');
const api = new URL(process.env.CRM_API_URL ?? 'http://localhost:5207');
const port = Number(process.env.PORT ?? 4400);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

const headers = documentedHeaders();

function proxy(req, res) {
  const upstream = httpRequest(
    { hostname: api.hostname, port: api.port, path: req.url, method: req.method, headers: { ...req.headers, host: api.host } },
    (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    },
  );
  upstream.on('error', () => {
    res.writeHead(502, { 'content-type': 'text/plain' });
    res.end('API no disponible');
  });
  req.pipe(upstream);
}

function serveFile(req, res) {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // normalize + comprobación de prefijo: /../ no puede salir de dist.
  let file = normalize(join(dist, path));
  if (!file.startsWith(dist + sep) && file !== dist) {
    res.writeHead(400).end();
    return;
  }
  let isFile = false;
  try {
    isFile = statSync(file).isFile();
  } catch {
    isFile = false;
  }
  if (!isFile) file = join(dist, 'index.html');
  const isIndex = file.endsWith('index.html');
  res.writeHead(200, {
    ...headers,
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': isIndex ? 'no-cache' : 'public, max-age=31536000, immutable',
  });
  createReadStream(file).pipe(res);
}

createServer((req, res) => {
  if (req.url?.startsWith('/api/') || req.url?.startsWith('/auth/')) proxy(req, res);
  else serveFile(req, res);
}).listen(port, () => console.log(`Build de producción en http://localhost:${port} (API: ${api.origin})`));
