import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { optimizeImages } from './scripts/optimize-images.mjs'
import { buildOfflineManifest } from './scripts/offline-manifest.mjs'

// Production requires the actual main deployment. Release-candidate Preview remains isolated.
import {deploymentMode,SUPABASE_HOST,SUPABASE_PUBLISHABLE_KEY} from './config/guide-environment.js';
const mode=deploymentMode(process.env);
process.env.VITE_GUIDE_ENV=mode;
if(mode!=='disabled'){
  process.env.VITE_SUPABASE_URL=SUPABASE_HOST;
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY=SUPABASE_PUBLISHABLE_KEY;
}

function guideServiceWorker() {
  let outDir;
  return {
    name: 'guide-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    async closeBundle() {
      const photos = await optimizeImages(join(outDir, 'images'));
      const originalBytes = photos.reduce((sum, photo) => sum + photo.original, 0);
      const detailBytes = photos.reduce((sum, photo) => sum + photo.variants[1280], 0);
      console.log('[guide-images] ' + photos.length + ' originals, ' + (photos.length * 3) +
        ' WebP variants; original bytes ' + originalBytes + ', detail bytes ' + detailBytes);
      const media = await buildOfflineManifest(outDir);
      console.log('[offline-pack] ' + media.filter(item => item.bytes > 0).length + '/' + media.length + ' media files; ' + media.reduce((sum,item) => sum + item.bytes,0) + ' bytes');
      const workerPath = join(outDir, 'sw.js');
      const [source, html, assets] = await Promise.all([
        readFile(workerPath, 'utf8'),
        readFile(join(outDir, 'index.html'), 'utf8'),
        readdir(join(outDir, 'assets'), { recursive: true, withFileTypes: true })
      ]);
      const paths = assets.filter(entry => entry.isFile()).map(entry => {
        const parent = entry.parentPath ?? entry.path;
        return '/' + join('assets', parent.slice(join(outDir, 'assets').length), entry.name).replaceAll('\\', '/');
      }).filter(path=>!/^\/assets\/admin[-.]/.test(path)).sort();
      const version = createHash('sha256')
        .update(source).update(html).update(JSON.stringify(paths)).update(JSON.stringify(media))
        .update(process.env.VERCEL_GIT_COMMIT_SHA || '').digest('hex').slice(0, 20);
      await writeFile(workerPath, source
        .replace("const BUILD_ID = 'development';", 'const BUILD_ID = ' + JSON.stringify(version) + ';')
        .replace('const BUILD_ASSETS = [];', 'const BUILD_ASSETS = ' + JSON.stringify(paths) + ';')
        .replace('const PACK_FILES = [];', 'const PACK_FILES = ' + JSON.stringify(media) + ';'));
    }
  };
}

export default defineConfig({
  plugins: [react(), guideServiceWorker()],
  build: { rollupOptions: { input: ['index.html', 'admin.html'] } },
  define: { 'import.meta.env.VITE_IMAGE_RELEASE': JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA || '3.0.0') },
})
