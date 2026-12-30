import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

function guideServiceWorker() {
  let outDir;
  return {
    name: 'guide-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    async closeBundle() {
      const workerPath = join(outDir, 'sw.js');
      const [source, html, assets] = await Promise.all([
        readFile(workerPath, 'utf8'),
        readFile(join(outDir, 'index.html'), 'utf8'),
        readdir(join(outDir, 'assets'), { recursive: true, withFileTypes: true })
      ]);
      const paths = assets.filter(entry => entry.isFile()).map(entry => {
        const parent = entry.parentPath ?? entry.path;
        return '/' + join('assets', parent.slice(join(outDir, 'assets').length), entry.name).replaceAll('\\', '/');
      }).sort();
      const version = createHash('sha256')
        .update(source).update(html).update(JSON.stringify(paths))
        .update(process.env.VERCEL_GIT_COMMIT_SHA || '').digest('hex').slice(0, 20);
      await writeFile(workerPath, source
        .replace("const BUILD_ID = 'development';", 'const BUILD_ID = ' + JSON.stringify(version) + ';')
        .replace('const BUILD_ASSETS = [];', 'const BUILD_ASSETS = ' + JSON.stringify(paths) + ';'));
    }
  };
}

export default defineConfig({
  plugins: [react(), guideServiceWorker()],
})
