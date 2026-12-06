import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const assets = new URL('../src/assets/', import.meta.url);
const photos = JSON.parse(
  await readFile(new URL('carousel-photos.json', assets), 'utf8'),
);
await mkdir(new URL('optimized/', assets), { recursive: true });
for (const { file, name } of photos) {
  const source = sharp(
    fileURLToPath(new URL(`fullsize/${file}`, assets)),
  ).autoOrient();
  const result = await source
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 82, effort: 6 })
    .toFile(fileURLToPath(new URL(`optimized/${name}.webp`, assets)));
  console.log(
    `${name}: ${result.width}×${result.height}, ${(result.size / 1024).toFixed(0)} KiB`,
  );
}
