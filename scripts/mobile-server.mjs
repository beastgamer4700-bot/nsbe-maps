import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { readFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.MOBILE_PORT || 4173);
const host = '0.0.0.0';
const mimeTypes = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2'
};

export function getLanAddress() {
  const interfaces = networkInterfaces();
  const preferred = ['en0', 'en1', 'en2', 'en3'];
  const names = [...preferred.filter(name => interfaces[name]),
    ...Object.keys(interfaces).filter(name => !preferred.includes(name))];
  for (const name of names) {
    if (/^(lo|awdl|llw|utun|bridge)/i.test(name)) continue;
    const address = interfaces[name]?.find(item => !item.internal && item.family === 'IPv4');
    if (address) return address.address;
  }
  return '127.0.0.1';
}

function resolveRequestPath(pathname) {
  if (pathname === '/' || pathname === '/index.html') return resolve(projectRoot, 'mapa3d.html');

  // Capacitor's optional haptics bridge is normally copied into www by
  // mobile:prepare. Map its two generated assets directly for source previews.
  if (pathname === '/js/vendor/capacitor.js') {
    return resolve(projectRoot, 'node_modules/@capacitor/core/dist/capacitor.js');
  }
  if (pathname === '/js/vendor/haptics.js') {
    return resolve(projectRoot, 'node_modules/@capacitor/haptics/dist/plugin.js');
  }

  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  const path = resolve(projectRoot, `.${decoded}`);
  if (path !== projectRoot && !path.startsWith(`${projectRoot}${sep}`)) return null;
  return path;
}

export function startMobileServer({ announce = true } = {}) {
  const reloadClients = new Set();
  let reloadTimer;
  const broadcastReload = () => {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      for (const client of reloadClients) client.write('data: reload\n\n');
    }, 120);
  };
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (pathname === '/__mobile-reload') {
      response.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      response.write('retry: 1000\n\n');
      reloadClients.add(response);
      request.on('close', () => reloadClients.delete(response));
      return;
    }
    const path = resolveRequestPath(pathname);
    if (!path) {
      response.writeHead(400).end('Bad request');
      return;
    }
    try {
      let contents = await readFile(path);
      if (extname(path).toLowerCase() === '.html') {
        const reloadClient = '<script>new EventSource("/__mobile-reload").onmessage=()=>location.reload();</script>';
        contents = Buffer.from(contents.toString('utf8').replace(/<\/body>/i, `${reloadClient}</body>`));
      }
      response.writeHead(200, {
        'Content-Type': mimeTypes[extname(path).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      if (request.method === 'HEAD') response.end();
      else response.end(contents);
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    }
  });

  server.listen(port, host, () => {
    if (!announce) return;
    const ip = getLanAddress();
    console.log(`\nMobile UI preview is ready`);
    console.log(`  iPhone Safari / Expo WebView: http://${ip}:${port}/?native=expo`);
    console.log(`  Capacitor live reload:        http://${ip}:${port}/?native=capacitor`);
    console.log(`  Listening on ${host}:${port}\n`);
  });
  let watcher;
  try {
    watcher = watch(projectRoot, { recursive: true }, (_event, filename) => {
      const changedPath = String(filename || '');
      if (/(^|[\\/])(?:\.git|node_modules|www|ios|android)(?:[\\/]|$)/.test(changedPath)) return;
      broadcastReload();
    });
    watcher.on('error', error => console.warn(`Live reload file watcher stopped: ${error.message}`));
  } catch (error) {
    console.warn(`Live reload file watcher unavailable: ${error.message}`);
  }
  server.on('close', () => watcher?.close());
  server.on('error', error => {
    console.error(`Mobile preview server failed: ${error.message}`);
    process.exitCode = 1;
  });
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  startMobileServer();
}
