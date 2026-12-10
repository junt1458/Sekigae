import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import test from 'node:test';
import { confirmManualPosture, inspectPng, opaquePng, shotNames, validateProfiles } from '../scripts/screenshot-support.mjs';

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
  assert.equal(validateProfiles(config).length, 8);
  assert.deepEqual(config.profiles.filter(p => p.os === 'ios' && !p.manualPosture).map(p => [p.width, p.height]),
    [[2622, 1206], [2868, 1320], [2752, 2064]]);
  assert.equal(new Set(config.profiles.map(p => p.id)).size, 8);
  for (const p of config.profiles.filter(p => p.id.startsWith('android-tablet'))) {
    assert.ok(p.height * 160 / p.density >= 600, 'tablet must have at least 600dp on its short side');
  }
  for (const change of [{ width: 9000 }, { width: 1080, height: 1920 }, { density: 0 }]) {
    assert.throws(() => validateProfiles({ profiles: [{ ...config.profiles.find(p => p.os === 'android'), ...change }] }));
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
  assert.match(output, /iphone-duo-outer: 2034×1398/);
  assert.match(output, /iphone-duo-inner: 2853×2007/);
  assert.doesNotMatch(output, /android-phone/);
  assert.throws(() => execFileSync(process.execPath, [script.pathname, '--profile', 'missing', '--dry-run'], { stdio: 'pipe' }));
});

test('Duo外画面／内画面は人の確認を待ち、寸法不一致なら再度切替を依頼する', async () => {
  for (const [id, posture, dimensions] of [
    ['iphone-duo-outer', 'closed', [2034, 1398]],
    ['iphone-duo-inner', 'open', [2853, 2007]],
  ]) {
    const profile = config.profiles.find(p => p.id === id);
    assert.equal(profile.manualPosture, posture);
    assert.deepEqual([profile.width, profile.height], dimensions);
    let prompts = 0, checks = 0;
    await confirmManualPosture(profile, async message => {
      prompts++;
      assert.match(message, new RegExp(dimensions.join('×')));
      if (prompts === 2) assert.match(message, /wrong size/);
      return '';
    }, () => { if (++checks === 1) throw new Error('wrong size'); });
    assert.equal(prompts, 2); assert.equal(checks, 2);
  }
});
test('Duoの確認を中止したら撮影確認へ進まず、通常端末は確認不要', async () => {
  const duo = config.profiles.find(p => p.manualPosture);
  let checked = false;
  await assert.rejects(confirmManualPosture(duo, async () => 'q', () => { checked = true; }), /中止/);
  assert.equal(checked, false);
  await confirmManualPosture(config.profiles[0], async () => { throw new Error('unexpected prompt'); }, () => {});
  assert.throws(() => validateProfiles({ profiles: [{ ...duo, manualPosture: 'unknown' }] }));
});
