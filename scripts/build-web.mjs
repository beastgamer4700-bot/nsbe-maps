import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'dist');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const file of ['index.html', 'mapa3d.html', 'hub.html', '_headers']) {
  await cp(path.join(root, file), path.join(output, file));
}
for (const directory of ['js']) {
  await cp(path.join(root, directory), path.join(output, directory), { recursive: true });
}

const assets = [
  'nsbe_logo.svg', 'rit_logo.svg', 'map-band.jpg', 'map-detail.jpg',
  'map-quad.jpg', 'map-tunnels.jpg', 'go-tigers.mp3'
];
await mkdir(path.join(output, 'assets'), { recursive: true });
for (const file of assets) {
  try {
    await cp(path.join(root, 'assets', file), path.join(output, 'assets', file));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

await mkdir(path.join(output, 'data'), { recursive: true });
for (const file of ['campus.json', 'rit_buildings.geojson']) {
  await cp(path.join(root, 'data', file), path.join(output, 'data', file));
}
