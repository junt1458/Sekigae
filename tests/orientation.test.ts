import assert from 'node:assert/strict';
import test from 'node:test';
import { foldPosture, orientationPolicy } from '../src/orientationPolicy';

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
test('閉じたDuoは内部画面の正方形に近いサイズが残っていても横固定', () => {
  const posture = foldPosture({ status: 'closed', angle: 0 });
  assert.equal(posture, 'closed');
  assert.equal(orientationPolicy(1000, 1100, posture), 'landscape');
  assert.equal(orientationPolicy(1100, 1000, posture), 'landscape');
});
test('開いたDuoは画面サイズ更新の前でも回転固定を解除する', () => {
  for (const status of ['fullyOpen', 'partiallyOpen']) {
    const posture = foldPosture({ status, angle: 120 });
    assert.equal(posture, 'open');
    assert.equal(orientationPolicy(390, 844, posture), 'adaptive');
  }
});
test('Androidのunknown+ほぼ0度も閉状態、API非対応時は比率へフォールバック', () => {
  assert.equal(foldPosture({ status: 'unknown', angle: 2 }), 'closed');
  assert.equal(foldPosture({ status: 'unknown', angle: 120 }), null);
  assert.equal(foldPosture(null), null);
  assert.equal(orientationPolicy(390, 844, foldPosture(null)), 'landscape');
});
