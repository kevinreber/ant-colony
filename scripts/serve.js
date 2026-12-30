// A tiny local server, because browsers refuse to load modules from file:// pages.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, normalize, extname } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' }, port = +process.env.PORT || 5173;
createServer(async (q, r) => {
  try { let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.includes('..') || p.includes('/.')) throw 0; if (p.endsWith('/')) p += 'index.html'; const b = await readFile(join(root, p)); r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Ant Colony is at http://localhost:${port}`));
