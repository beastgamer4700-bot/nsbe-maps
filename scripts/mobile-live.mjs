import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { getLanAddress, startMobileServer } from './mobile-server.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const configPath = resolve(root, 'capacitor.config.json');
const port = Number(process.env.MOBILE_PORT || 4173);
const suppliedUrl = process.env.CAP_SERVER_URL;
let server = null;

let liveUrl;
if (suppliedUrl) {
  liveUrl = new URL(suppliedUrl);
} else {
  const ip = getLanAddress();
  if (ip === '127.0.0.1') throw new Error('No local network IPv4 address found. Connect to Wi-Fi or set CAP_SERVER_URL.');
  server = startMobileServer();
  liveUrl = new URL(`http://${ip}:${port}/`);
}
liveUrl.searchParams.set('native', 'capacitor');

try {
  if (server) await once(server, 'listening');
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  config.server = { ...(config.server || {}), url: liveUrl.toString() };
  await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
  console.log(`Capacitor live reload URL: ${liveUrl.toString()}`);
  execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['cap', 'sync', 'ios'], {
    cwd: root,
    stdio: 'inherit'
  });
  console.log('\nOpen ios/App/App.xcworkspace in Xcode and run the app on an iPhone on the same Wi-Fi.');
  console.log('Keep this terminal running for live edits. Run npm run mobile:sync when you want a bundled standalone build.');
} catch (error) {
  server?.close();
  throw error;
}

if (server) {
  process.on('SIGINT', () => server.close(() => process.exit(0)));
  process.on('SIGTERM', () => server.close(() => process.exit(0)));
}
