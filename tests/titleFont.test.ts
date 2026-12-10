import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import artwork from '../src/titleArtwork.json';
import { homeArtworkLayout } from '../src/homeArtworkLayout';

const font = readFileSync(new URL('../assets/Kazesawa-Bold.ttf', import.meta.url));
function table(tag: string) {
  for (let index = 0; index < font.readUInt16BE(4); index++) {
    const record = 12 + index * 16;
    if (font.toString('ascii', record, record + 4) === tag) {
      const offset = font.readUInt32BE(record + 8), length = font.readUInt32BE(record + 12);
      return font.subarray(offset, offset + length);
    }
  }
  throw new Error(`Missing TTF table: ${tag}`);
}

test('旧iOSのタイトル用TTFと生成した字形の出典が一致する', () => {
  assert.equal(font.readUInt32BE(0), 0x00010000);
  const names = table('name');
  const strings = names.readUInt16BE(4);
  const postScriptNames: string[] = [];
  for (let index = 0; index < names.readUInt16BE(2); index++) {
    const record = 6 + index * 12;
    if (names.readUInt16BE(record + 6) !== 6) continue;
    const start = strings + names.readUInt16BE(record + 10);
    const bytes = Buffer.from(names.subarray(start, start + names.readUInt16BE(record + 8)));
    postScriptNames.push(names.readUInt16BE(record) === 3 ? bytes.swap16().toString('utf16le') : bytes.toString('ascii'));
  }
  assert.ok(postScriptNames.includes('Kazesawa-Bold'));
  const component = readFileSync(new URL('../src/HomeTitle.tsx', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.equal(artwork.sourceFont, 'Kazesawa-Bold');
  assert.equal(artwork.sourceSha256, createHash('sha256').update(font).digest('hex'));
  assert.equal(artwork.text, '席替え');
  assert.equal(artwork.paths.length, 3);
  assert.match(component, /<Path\b/);
  assert.doesNotMatch(component, /<Text\b|lineHeight|numberOfLines/);
  assert.doesNotMatch(component, /fontWeight:/);
  assert.match(app, /'Kazesawa-Bold': require\('\.\.\/assets\/Kazesawa-Bold\.ttf'\)/);
  assert.match(app, /'BokutachinoGothic': require\('\.\.\/assets\/bokutachi\.otf'\)/);
});

test('字形の表示枠は全サイズで黒板に収まり、テキスト行高に依存しない', () => {
  assert.ok(artwork.width > 0 && artwork.height > 0 && artwork.unitsPerEm > 0);
  for (const [width, height] of [[568, 320], [844, 390], [390, 844], [720, 540], [540, 720], [1024, 768]]) {
    const frame = homeArtworkLayout(width, height);
    const scale = Math.min(frame.fontSize / artwork.unitsPerEm, frame.width / artwork.width, frame.height / artwork.height);
    assert.ok(artwork.width * scale <= frame.width);
    assert.ok(artwork.height * scale <= frame.height);
    assert.ok(artwork.height * scale > 0);
  }
});

test('席・替・えの字形を同梱し、日本語だけ標準書体へ落ちない', () => {
  const cmap = table('cmap');
  const subtables: number[] = [];
  for (let index = 0; index < cmap.readUInt16BE(2); index++) {
    const record = 4 + index * 8;
    if (cmap.readUInt16BE(record) === 3) {
      const offset = cmap.readUInt32BE(record + 4);
      if (cmap.readUInt16BE(offset) === 4) subtables.push(offset);
    }
  }
  assert.ok(subtables.length > 0);
  for (const character of '席替え') {
    const code = character.charCodeAt(0);
    assert.ok(subtables.some(offset => {
      const count = cmap.readUInt16BE(offset + 6) / 2;
      const ends = offset + 14, starts = ends + count * 2 + 2;
      const deltas = starts + count * 2, ranges = deltas + count * 2;
      for (let segment = 0; segment < count; segment++) {
        const start = cmap.readUInt16BE(starts + segment * 2), end = cmap.readUInt16BE(ends + segment * 2);
        if (code < start || code > end) continue;
        const delta = cmap.readInt16BE(deltas + segment * 2), range = cmap.readUInt16BE(ranges + segment * 2);
        if (range === 0) return ((code + delta) & 0xffff) !== 0;
        const glyph = cmap.readUInt16BE(ranges + segment * 2 + range + (code - start) * 2);
        return glyph !== 0 && ((glyph + delta) & 0xffff) !== 0;
      }
      return false;
    }), `${character} must have its own glyph`);
  }
});

test('フォントは旧iOS版に同梱されていたファイルから変更しない', () => {
  // Verified against origin/old/ios-native-swift:席替え/Resources/*.
  assert.equal(createHash('sha256').update(font).digest('hex'),
    '0efbd4a19c1e17e1e9f7af693bb759666b18903bd3ed49e6338686f8753314e4');
  assert.equal(createHash('sha256').update(readFileSync(new URL('../assets/bokutachi.otf', import.meta.url))).digest('hex'),
    '7e1313f0b4e3fbffa29e0b7c7e538710d5fd66e281653e1eb3bebe39ca813d7e');
});
