import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import test from 'node:test';
import { inspectPng, opaquePng, shotNames, validateProfiles } from '../scripts/screenshot-support.mjs';

const config = JSON.parse(readFileSync(new URL('../screenshots/profiles.json', import.meta.url), 'utf8'));
// Synthetic PNG chunks: tests exercise image decoding, not external images.
function chunk(type, data) {
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length); result.write(type, 4); data.copy(result, 8);
  return result;
}
function png(width, height, color = 6, filter = 0, alpha = 255) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = color;
  const channels = color === 6 ? 4 : 3;
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const row = Buffer.from(Array.from({ length: stride }, (_, x) => x % channels === 3 ? alpha : (x * 31 + y * 17) % 256));
    raw[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? row[x - channels] : 0, b = previous[x], c = x >= channels ? previous[x - channels] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const predictor = [0, a, b, Math.floor((a + b) / 2), pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
      raw[y * (stride + 1) + 1 + x] = (row[x] - predictor) & 255;
    }
    previous = row;
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('store profiles cover iPhone medium/large, iPad and three Android listing slots', () => {
  assert.equal(validateProfiles(config).length, 6);
  assert.deepEqual(config.profiles.filter(p => p.os === 'ios').map(p => [p.width, p.height]),
    [[2622, 1206], [2868, 1320], [2752, 2064]]);
  assert.equal(new Set(config.profiles.map(p => p.id)).size, 6);
  for (const p of config.profiles.filter(p => p.id.startsWith('android-tablet'))) {
    assert.ok(p.height * 160 / p.density >= 600, 'tablet must have at least 600dp on its short side');
  }
  for (const change of [{ width: 9000 }, { width: 1080, height: 1920 }, { density: 0 }]) {
    assert.throws(() => validateProfiles({ profiles: [{ ...config.profiles[3], ...change }] }));
  }
  assert.throws(() => validateProfiles({ profiles: [config.profiles[0], config.profiles[0]] }));
});

for (let filter = 0; filter < 5; filter++) {
  test(`losslessly remove opaque alpha with PNG filter ${filter}`, () => {
    const rgb = opaquePng(png(3, 2, 6, filter));
    assert.deepEqual(inspectPng(rgb, { width: 3, height: 2 }), { width: 3, height: 2, alpha: false });
    const length = rgb.readUInt32BE(33);
    const pixels = inflateSync(rgb.subarray(41, 41 + length));
    const expected = [];
    for (let y = 0; y < 2; y++) {
      expected.push(0);
      for (let x = 0; x < 12; x++) if (x % 4 !== 3) expected.push((x * 31 + y * 17) % 256);
    }
    assert.deepEqual(pixels, Buffer.from(expected));
  });
}

test('reject transparent, invalid, wrong-size and unconverted RGBA images', () => {
  assert.throws(() => opaquePng(png(3, 2, 6, 0, 128)), /transparent/);
  assert.throws(() => opaquePng(Buffer.from('invalid')), /PNG/);
  assert.throws(() => inspectPng(png(3, 2), { width: 3, height: 2 }), /alpha/);
  assert.throws(() => inspectPng(opaquePng(png(3, 2)), { width: 4, height: 2 }), /Expected/);
  const rgb = png(3, 2, 2);
  assert.equal(opaquePng(rgb), rgb);
});

test('flow captures exactly eight expected native screens without saving or opening external pages', () => {
  const flow = readFileSync(new URL('../screenshots/store.yaml', import.meta.url), 'utf8');
  assert.deepEqual([...flow.matchAll(/^- takeScreenshot: (.+)$/gm)].map(m => m[1]), shotNames);
  assert.match(flow, /setOrientation: LANDSCAPE_LEFT/);
  assert.doesNotMatch(flow, /tapOn: (この画像を写真に保存|データを保存|共有|使い方|お知らせ)/);
  assert.match(flow, /tapOn: 写真に保存/);
});

test('dry-run works without native tools, rejects unknown profiles and filters by OS', () => {
  const script = new URL('../scripts/store-screenshots.mjs', import.meta.url);
  const output = execFileSync(process.execPath, [script.pathname, '--os', 'ios', '--dry-run'], { encoding: 'utf8' });
  assert.match(output, /ipad-13/);
  assert.doesNotMatch(output, /android-phone/);
  assert.throws(() => execFileSync(process.execPath, [script.pathname, '--profile', 'missing', '--dry-run'], { stdio: 'pipe' }));
});
