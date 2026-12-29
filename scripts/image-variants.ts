/**
 * Pre-builds the width variants lib/image-loader.ts points local images at:
 * every raster under public/ → public/_img/<path>.<width>.webp.
 *
 * Runs before `next build` (npm run build, and the CI e2e job). Skips a
 * variant that is already newer than its source, so re-runs are cheap.
 * Run: npm run images:variants
 */
import { readdir, stat, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';
import {
  VARIANT_WIDTHS,
  VARIANT_DIR,
  isResizableLocal,
  localVariantPath,
} from '../lib/image-variants';

const PUBLIC = path.resolve(__dirname, '../public');

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full === path.join(PUBLIC, VARIANT_DIR)) continue;
      out.push(...(await walk(full)));
    } else {
      out.push(full);
    }
  }
  return out;
}

async function isFresh(target: string, sourceMtime: number): Promise<boolean> {
  try {
    return (await stat(target)).mtimeMs >= sourceMtime;
  } catch {
    return false;
  }
}

async function main() {
  const started = Date.now();
  const sources = (await walk(PUBLIC))
    .map(file => '/' + path.relative(PUBLIC, file).split(path.sep).join('/'))
    .filter(isResizableLocal);

  const jobs: Array<() => Promise<boolean>> = [];
  for (const src of sources) {
    const input = path.join(PUBLIC, src);
    const { mtimeMs } = await stat(input);
    for (const width of VARIANT_WIDTHS) {
      const output = path.join(PUBLIC, localVariantPath(src, width));
      jobs.push(async () => {
        if (await isFresh(output, mtimeMs)) return false;
        await mkdir(path.dirname(output), { recursive: true });
        await sharp(input)
          .rotate() // honour EXIF orientation before the metadata is dropped
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 75 })
          .toFile(output);
        return true;
      });
    }
  }

  let built = 0;
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      if (await job()) built++;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism() - 1) }, worker));

  console.log(
    `image-variants: ${sources.length} images × ${VARIANT_WIDTHS.length} widths, ` +
      `${built} built, ${jobs.length - built} fresh, ${((Date.now() - started) / 1000).toFixed(1)}s`
  );
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
