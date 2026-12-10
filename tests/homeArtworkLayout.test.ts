import assert from 'node:assert/strict';
import test from 'node:test';
import { homeArtworkLayout } from '../src/homeArtworkLayout';

test('タイトルは背景の黒板に追従し、中央coverの縦クロップも考慮する', () => {
  const frame = homeArtworkLayout(1280, 800);
  assert.deepEqual(frame, { left: 306, top: 228, width: 758, height: 150, fontSize: 84, lineHeight: 92.4 });
  const landscape = homeArtworkLayout(844, 390);
  const scale = 844 / 1280;
  assert.equal(landscape.top, (390 - 800 * scale) / 2 + 228 * scale);
  assert.ok(landscape.lineHeight < landscape.height);
});
test('小型横画面・タブレット・Duo相当の縦横でも文字が黒板の可視範囲に収まる', () => {
  for (const [width, height] of [[568, 320], [844, 390], [390, 844], [1024, 768], [720, 540], [540, 720]]) {
    const frame = homeArtworkLayout(width, height);
    assert.ok(frame.left >= 16);
    assert.ok(frame.top >= 8);
    assert.ok(frame.left + frame.width <= width - 16 + 1e-9);
    assert.ok(frame.top + frame.height <= height - 8 + 1e-9);
    assert.ok(frame.lineHeight <= frame.height);
    assert.ok(frame.fontSize * 3 <= frame.width);
  }
});
