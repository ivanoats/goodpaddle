import { copyFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import pkg from 'maplibre-gl/package.json' with { type: 'json' };

// MapLibre's module and worker import the shared module by relative URL.
// Start clean so an upgrade doesn't ship, or budget-check, the previous version.
const root = join('public', 'maplibre');
const target = join(root, pkg.version);
await rm(root, { recursive: true, force: true });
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
