import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const webToken = String(process.env.MAPBOX_WEB_ACCESS_TOKEN || '').trim();
const nativeToken = String(process.env.MAPBOX_NATIVE_ACCESS_TOKEN || '').trim();
if ((webToken && !nativeToken) || (!webToken && nativeToken)) {
  throw new Error('Set both Mapbox token variables or leave both empty.');
}
if (webToken && !/^pk\.[A-Za-z0-9._-]+$/.test(webToken)) {
  throw new Error('MAPBOX_WEB_ACCESS_TOKEN must be a public Mapbox pk.* token.');
}
if (nativeToken && !/^pk\.[A-Za-z0-9._-]+$/.test(nativeToken)) {
  throw new Error('MAPBOX_NATIVE_ACCESS_TOKEN must be a public Mapbox pk.* token.');
}
if (!webToken) console.warn('Building without Mapbox tokens; the map will require configuration before use.');

const configPath = resolve(root, 'js/mapbox-config.generated.js');
const generated = `// Generated during build. Do not commit token values.\nwindow.MAPBOX_WEB_ACCESS_TOKEN = ${JSON.stringify(webToken)};\nwindow.MAPBOX_NATIVE_ACCESS_TOKEN = ${JSON.stringify(nativeToken)};\n`;
await writeFile(configPath, generated, { mode: 0o644 });
