// Development-only generator. Pass an external opentype.js@1.3.4 module path;
// no font parser is bundled with the app.
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { resolve } = require('node:path');
const opentype = require(process.argv[2] ? resolve(process.argv[2]) : 'opentype.js');

const source = resolve(__dirname, '../assets/Kazesawa-Bold.ttf');
const sourceSha256 = createHash('sha256').update(readFileSync(source)).digest('hex');
if (sourceSha256 !== '0efbd4a19c1e17e1e9f7af693bb759666b18903bd3ed49e6338686f8753314e4') {
  throw new Error('Expected the unchanged legacy iOS Kazesawa-Bold.ttf');
}
const font = opentype.loadSync(source);
const text = '席替え';
if ([...text].some(character => !font.charToGlyphIndex(character))) throw new Error('Missing title glyph');
const paths = font.getPaths(text, 0, 0, font.unitsPerEm, { kerning: true });
const boxes = paths.map(path => path.getBoundingBox());
const padding = 24;
const x = Math.floor(Math.min(...boxes.map(box => box.x1))) - padding;
const y = Math.floor(Math.min(...boxes.map(box => box.y1))) - padding;
const width = Math.ceil(Math.max(...boxes.map(box => box.x2))) + padding - x;
const height = Math.ceil(Math.max(...boxes.map(box => box.y2))) + padding - y;
process.stdout.write(JSON.stringify({
  sourceFont: font.names.postScriptName.en,
  sourceSha256,
  text,
  unitsPerEm: font.unitsPerEm,
  x, y, width, height,
  paths: paths.map(path => path.toPathData(2)),
}, null, 2) + '\n');
