// A tiny static server for working on the site: node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { ROOT } from './lib.mjs';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
};
const port = +process.argv[2] || 8080;
createServer(async (q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const b = await readFile(join(ROOT, 'site', path.endsWith('/') ? path + 'index.html' : path));
    r.writeHead(200, {
      'Content-Type':
        types[extname(path)] ?? (path.endsWith('/') ? types['.html'] : 'application/octet-stream'),
      'Cache-Control': 'no-store',
    });
    r.end(b);
  } catch {
    r.writeHead(404);
    r.end('Not found');
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
