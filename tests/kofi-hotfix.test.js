import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
test('footer donation is a visible direct external Ko-fi link in both languages',()=>{
 assert.match(app, /<a className="support-kofi-link" href="https:\/\/ko-fi\.com\/francescobolognesi" target="_blank" rel="noopener noreferrer">/);
 assert.match(app, /Offrimi un caffè/);
 assert.match(app, /Buy me a coffee/);
 assert.doesNotMatch(css, /\.support-box-small\s+a\s*\{[^}]*display\s*:\s*none/);
 assert.match(css, /\.support-box-small \.support-kofi-link\s*\{[^}]*display:\s*inline-flex/);
 assert.match(css, /\.support-box-small \.support-kofi-link\s*\{[^}]*width:\s*auto/);
});
