import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import pkg from 'maplibre-gl/package.json' with { type: 'json' };

// MapLibre's module and worker import the shared module by relative URL.
const target = join('public', 'maplibre', pkg.version);
await mkdir(target, { recursive: true });
const assets = [
  'maplibre-gl.mjs',
  'maplibre-gl-worker.mjs',
  'maplibre-gl-shared.mjs',
  'maplibre-gl.css',
];
await Promise.all(
  assets.map((name) =>
    copyFile(
      new URL(import.meta.resolve(`maplibre-gl/dist/${name}`)),
      join(target, name),
    ),
  ),
);
