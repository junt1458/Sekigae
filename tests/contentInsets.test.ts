import assert from 'node:assert/strict';
import test from 'node:test';
import { contentInsets, Insets, Region } from '../src/contentInsets';

const zero: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
test('Expo Goのフォールバックではカメラ用safe areaを残し、ホームバーの余白は取らない', () => {
  const safe = { top: 20, right: 59, bottom: 21, left: 59 };
  assert.deepEqual(contentInsets(844, 390, safe, []), { ...safe, bottom: 0 });
  assert.equal(safe.bottom, 21);
});
test('予約領域が使えるフルスクリーンでは古いsafe areaや固定84ptを加算しない', () => {
  const safe = { top: 80, right: 100, bottom: 60, left: 100 };
  assert.deepEqual(contentInsets(844, 390, safe, [], true), zero);
  const camera: Region = { kind: 'occlusion', frame: { x: 744, y: 8, width: 80, height: 30 } };
  assert.deepEqual(contentInsets(844, 390, safe, [camera], true), { ...zero, top: 38 });
});
test('回転後の実際のカメラとレール寸法だけを避ける', () => {
  const rail: Region = { kind: 'occlusion', frame: { x: 0, y: 0, width: 32, height: 390 } };
  assert.deepEqual(contentInsets(844, 390, zero, [rail], true), { ...zero, left: 32 });
  const rotated: Region = { kind: 'occlusion', frame: { x: 812, y: 0, width: 32, height: 390 } };
  assert.deepEqual(contentInsets(844, 390, zero, [rotated], true), { ...zero, right: 32 });
});
test('画面外・サイズ0・中央ヒンジは余白を追加しない', () => {
  const regions: Region[] = [
    { kind: 'division', frame: { x: 420, y: 0, width: 4, height: 390 } },
    { kind: 'occlusion', frame: { x: 1000, y: 0, width: 50, height: 50 } },
    { kind: 'occlusion', frame: { x: 0, y: -100, width: 50, height: 50 } },
    { kind: 'occlusion', frame: { x: 0, y: 0, width: 0, height: 390 } },
  ];
  assert.deepEqual(contentInsets(844, 390, zero, regions, true), zero);
});
