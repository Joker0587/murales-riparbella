import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { optimizedImageUrl, IMAGE_WIDTHS } from '../src/utils/images.js';
import { optimizeImages } from '../scripts/optimize-images.mjs';

test('local image derivatives preserve the original extension and release cache key', () => {
  assert.equal(optimizedImageUrl('/images/amore-pentola.jpeg?v=41', 160, 'abc'), '/images/optimized/amore-pentola.jpeg.160.webp?v=abc');
  assert.equal(optimizedImageUrl('/images/amore-pentola.jpg', 1280), '/images/optimized/amore-pentola.jpg.1280.webp');
  for (const original of ['/images/example.svg','https://example.com/image.jpg','/images/a/b.jpg',null]) {
    assert.equal(optimizedImageUrl(original,640,'abc'),original);
  }
  assert.equal(optimizedImageUrl('/images/photo.jpg',37),'/images/photo.jpg');
});
test('WebP conversion creates 3 bounded variants without changing the original', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'riparbella-webp-'));
  try {
    const original = join(dir,'test.jpg');
    await sharp({create:{width:1600,height:1000,channels:3,background:'#56789a'}}).jpeg().toFile(original);
    const before = await readFile(original);
    const report = await optimizeImages(dir);
    assert.equal(report.length,1);
    assert.deepEqual(await readFile(original), before);
    for(const size of IMAGE_WIDTHS) {
      const metadata = await sharp(join(dir,'optimized','test.jpg.'+size+'.webp')).metadata();
      assert.equal(metadata.format,'webp');
      assert.ok(metadata.width <= size && metadata.height <= size);
      assert.equal(metadata.width, size);
    }
  } finally { await rm(dir,{recursive:true,force:true}); }
});
