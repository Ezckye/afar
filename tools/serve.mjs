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
    const b = await readFile(join(ROOT, 'site', path.endsWith('/') ? path + 'index.html' : path)),
      type = types[extname(path)] ?? (path.endsWith('/') ? types['.html'] : 'application/octet-stream'),
      // The asteroids' files are only read in parts.
      [, from, to] = q.headers.range?.match(/^bytes=(\d+)-(\d*)$/) ?? [];
    if (from !== undefined && +from < b.length) {
      const end = to ? Math.min(+to, b.length - 1) : b.length - 1;
      r.writeHead(206, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Range': `bytes ${from}-${end}/${b.length}` });
      return void r.end(b.subarray(+from, end + 1));
    }
    r.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    r.end(b);
  } catch {
    r.writeHead(404);
    r.end('Not found');
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
