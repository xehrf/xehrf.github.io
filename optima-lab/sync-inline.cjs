#!/usr/bin/env node
// Rebuild the embedded practice modules without altering application code.
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const index = path.join(root, 'index.html');
let html = fs.readFileSync(index, 'utf8');
for (const name of ['practice-core.js','practice-continuous.js','practice-discrete.js','practice-networks.js','practice.css']) {
  const start = '/* BEGIN INLINE ' + name + ' */';
  const end = '/* END INLINE ' + name + ' */';
  const a = html.indexOf(start), b = html.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error('Missing inline markers: ' + name);
  const source = fs.readFileSync(path.join(root, name), 'utf8');
  if (/<\/(?:script|style)/i.test(source)) throw new Error('Unsafe closing HTML tag in ' + name);
  html = html.slice(0, a + start.length) + '\n' + source + '\n' + html.slice(b);
}
fs.writeFileSync(index, html);
console.log('Updated inline practice modules.');
