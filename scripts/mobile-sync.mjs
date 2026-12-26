import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const configPath = resolve(root, 'capacitor.config.json');
const config = JSON.parse(await readFile(configPath, 'utf8'));
if (config.server?.url) {
  delete config.server.url;
  if (Object.keys(config.server).length === 0) delete config.server;
  await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
  console.log('Removed temporary Capacitor live-reload URL.');
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
execFileSync(npm, ['run', 'mobile:prepare'], { cwd: root, stdio: 'inherit' });
execFileSync(npx, ['cap', 'sync'], { cwd: root, stdio: 'inherit' });
