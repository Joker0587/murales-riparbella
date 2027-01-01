import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../'+p, import.meta.url), 'utf8');
test('immersive opening uses the existing optimized hero image and visit progress',()=>{
  const app = read('src/App.jsx');
  assert.match(app, /<GuideImage src="\/images\/memoria-desiderio.jpg" alt="" className="immersive-hero-photo" variant="detail" fetchPriority="high"/);
  assert.match(app, /const visitProgress = passportProgress\(murals, visitedIds\)/);
  assert.match(app, /className="hero-visit-meter" onClick=\{\(\) => goToSection\('passaporto'\)\}/);
});
test('motion respects accessibility and never animates the geographic marker wrapper',()=>{
  const css = read('src/immersive.css');
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(prefers-contrast: more\)/);
  assert.doesNotMatch(css, /leaflet-preview-marker-wrap/);
  assert.match(css,/\.app \.experience-audio-dock\.is-playing \.audio-motion i/);
  assert.match(read('src/main.jsx'), /import '\.\/immersive\.css'/);
});
