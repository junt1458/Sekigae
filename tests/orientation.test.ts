import assert from 'node:assert/strict';
import test from 'node:test';
import { orientationPolicy } from '../src/orientationPolicy';

test('細長いスマートフォンは、回転前後とも横表示固定', () => {
  for (const [width, height] of [[390, 844], [375, 667], [320, 568], [540, 1800]]) {
    assert.equal(orientationPolicy(width, height), 'landscape');
    assert.equal(orientationPolicy(height, width), 'landscape');
  }
});
test('iPad・16:10タブレット・開いたDuo・正方形は縦横対応', () => {
  for (const [width, height] of [[768, 1024], [800, 1280], [1800, 2700], [1344, 1892], [900, 900]]) {
    assert.equal(orientationPolicy(width, height), 'adaptive');
    assert.equal(orientationPolicy(height, width), 'adaptive');
  }
});
test('開閉により通常のスマートフォン比率からDuo比率へ変更できる', () => {
  assert.equal(orientationPolicy(720, 1600), 'landscape');
  assert.equal(orientationPolicy(1480, 1600), 'adaptive');
  assert.equal(orientationPolicy(720, 1600), 'landscape');
});
test('無効なサイズでは固定せず、後続の有効なサイズ通知を待つ', () => {
  for (const [width, height] of [[0, 0], [-1, 844], [Infinity, 844], [NaN, 844]]) {
    assert.equal(orientationPolicy(width, height), 'adaptive');
  }
});
