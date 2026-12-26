import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const web = new URL('../www/', import.meta.url);

await rm(web, { recursive: true, force: true });
await mkdir(web, { recursive: true });
await cp(new URL('mapa3d.html', root), new URL('index.html', web));
await cp(new URL('hub.html', root), new URL('hub.html', web));
await cp(new URL('js/', root), new URL('js/', web), { recursive: true });
await cp(new URL('assets/', root), new URL('assets/', web), { recursive: true });
await cp(new URL('data/', root), new URL('data/', web), { recursive: true });
await mkdir(new URL('js/vendor/', web), { recursive: true });
await cp(new URL('node_modules/@capacitor/core/dist/capacitor.js', root), new URL('js/vendor/capacitor.js', web));
await cp(new URL('node_modules/@capacitor/haptics/dist/plugin.js', root), new URL('js/vendor/haptics.js', web));
