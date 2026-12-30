import sharp from 'sharp';
import { mkdir, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

export const imageWidths = [160, 640, 1280];
const quality = { 160: 72, 640: 77, 1280: 82 };

// Build derivatives only. Originals, metadata-bearing source files and audio are untouched.
export async function optimizeImages(directory) {
  const output = join(directory, 'optimized');
  await mkdir(output, { recursive: true });
  const files = (await readdir(directory, { withFileTypes: true }))
    .filter(entry => entry.isFile() && /\.(?:jpe?g|png)$/i.test(entry.name));
  const report = [];
  for (const { name } of files) {
    const input = join(directory, name);
    const original = (await stat(input)).size;
    const variants = {};
    for (const width of imageWidths) {
      const target = join(output, name + '.' + width + '.webp');
      const info = await sharp(input).autoOrient().resize({
        width, height: width, fit: 'inside', withoutEnlargement: true
      }).webp({ quality: quality[width], effort: 4 }).toFile(target);
      variants[width] = info.size;
    }
    report.push({ name, original, variants });
  }
  return report;
}
