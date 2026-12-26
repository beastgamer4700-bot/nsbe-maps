import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appDir = path.join(repo, 'expo-app');
let html = await readFile(path.join(repo, 'mapa3d.html'), 'utf8');
const inlineHashes = [];
function inlineScript(source) {
  const body = `\n${source}\n`;
  inlineHashes.push(`'sha256-${createHash('sha256').update(body).digest('base64')}'`);
  return `<script>${body}</script>`;
}

const jsonFiles = ['data/rit_buildings.geojson', 'data/campus.json'];
const bundledJson = Object.fromEntries(await Promise.all(jsonFiles.map(async file => [
  file,
  await readFile(path.join(repo, file), 'utf8')
])));

const fetchShim = `(() => {
  const bundled = ${JSON.stringify(bundledJson)};
  const networkFetch = window.fetch.bind(window);
  window.fetch = (input, options) => {
    const value = typeof input === 'string' ? input : input.url;
    let pathname = value;
    try { pathname = new URL(value, document.baseURI).pathname; } catch {}
    pathname = pathname.replace(/^\\/+/, '');
    if (Object.prototype.hasOwnProperty.call(bundled, pathname)) {
      return Promise.resolve(new Response(bundled[pathname], {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      }));
    }
    return networkFetch(input, options);
  };
})();`;

html = html.replace('<script src="js/native-mode.js"></script>', inlineScript(
  'document.documentElement.classList.add("native-app");'
));
html = html.replace('<body>', `<body>\n${inlineScript(fetchShim)}`);
html = html.replace('href="hub.html"', 'href="https://github.com/beastgamer4700-bot/nsbe-maps"');

const localScripts = [
  'mapbox-config.js',
  'mapbox-config.generated.js',
  'mapbox-loader.js',
  'clouds.js',
  'ritchie.js',
  'locator.js',
  'routing.js',
  'campuslife.js',
  'tunnelreveal.js',
  'startup-polish.js',
  'map3d.js'
];
for (const name of localScripts) {
  let source;
  try {
    source = await readFile(path.join(repo, 'js', name), 'utf8');
  } catch (error) {
    if (name !== 'mapbox-config.generated.js' || error.code !== 'ENOENT') throw error;
    source = 'window.MAPBOX_WEB_ACCESS_TOKEN = ""; window.MAPBOX_NATIVE_ACCESS_TOKEN = "";';
  }
  html = html.replace(
    `<script src="js/${name}"></script>`,
    inlineScript(source)
  );
}
html = html.replace('<script src="js/capacitor-haptics.js"></script>', '');
html = html.replace(/(<meta http-equiv="Content-Security-Policy" content=")([^\"]*script-src 'self')/, `$1$2 ${inlineHashes.join(' ')}`);

for (const [name, mime] of [['nsbe_logo.svg', 'image/svg+xml'], ['rit_logo.svg', 'image/svg+xml']]) {
  const bytes = await readFile(path.join(repo, 'assets', name));
  const dataUri = `data:${mime};base64,${bytes.toString('base64')}`;
  html = html.replaceAll(`src="assets/${name}"`, `src="${dataUri}"`);
}

await writeFile(path.join(appDir, 'site-content.js'), `export default ${JSON.stringify(html)};\n`);
console.log('Prepared the local campus map for Expo Go.');
