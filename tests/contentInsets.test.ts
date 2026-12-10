import assert from 'node:assert/strict';
import test from 'node:test';
import { contentInsets, Insets, Region } from '../src/contentInsets';

const zero: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
test('通常のセーフエリアはそのまま適用し、入力値を変更しない', () => {
  const safe = { top: 20, right: 59, bottom: 21, left: 59 };
  assert.deepEqual(contentInsets(844, 390, safe, []), safe);
  assert.deepEqual(safe, { top: 20, right: 59, bottom: 21, left: 59 });
});
test('Duoの右レールは通常のセーフエリアが遅れても84pt以上避ける', () => {
  assert.deepEqual(contentInsets(844, 390, zero, [], 'trailing'), { ...zero, right: 84 });
  assert.deepEqual(contentInsets(844, 390, { ...zero, right: 100 }, [], 'trailing'), { ...zero, right: 100 });
});
test('回転でレールが左側に移っても左を避ける', () => {
  assert.deepEqual(contentInsets(844, 390, zero, [], 'leading'), { ...zero, left: 84 });
});
test('右上のカメラ領域がセーフエリア外にあっても本文を重ねない', () => {
  const camera: Region = { kind: 'occlusion', frame: { x: 744, y: 8, width: 80, height: 30 } };
  assert.deepEqual(contentInsets(844, 390, zero, [camera]), { ...zero, top: 38 });
  assert.deepEqual(contentInsets(844, 390, { ...zero, top: 20, right: 84 }, [camera]),
    { ...zero, top: 20, right: 100 });
});
test('既存のセーフエリアがカバーする領域の余白を二重加算しない', () => {
  const rail: Region = { kind: 'occlusion', frame: { x: 760, y: 0, width: 84, height: 390 } };
  assert.deepEqual(contentInsets(844, 390, { ...zero, right: 84 }, [rail]), { ...zero, right: 84 });
  assert.deepEqual(contentInsets(844, 390, zero, [rail]), { ...zero, right: 84 });
});
test('画面外・サイズ0の領域とコンテンツを隠さない中央ヒンジは無視する', () => {
  const regions: Region[] = [
    { kind: 'division', frame: { x: 420, y: 0, width: 4, height: 390 } },
    { kind: 'occlusion', frame: { x: 1000, y: 0, width: 50, height: 50 } },
    { kind: 'occlusion', frame: { x: 0, y: -100, width: 50, height: 50 } },
    { kind: 'occlusion', frame: { x: 0, y: 0, width: 0, height: 390 } },
  ];
  assert.deepEqual(contentInsets(844, 390, zero, regions), zero);
});
