import assert from 'node:assert/strict';
import test from 'node:test';
import { A4_EXPORT_SIZE, EXPORT_CANVAS_SIZE, exportCaptureSize, fitExportPreview } from '../src/exportCanvas';

test('A4横の出力と描画テンプレートは画面サイズによらない', () => {
  assert.deepEqual(A4_EXPORT_SIZE, { width: 3508, height: 2480 });
  assert.equal(EXPORT_CANVAS_SIZE.width / EXPORT_CANVAS_SIZE.height, 3508 / 2480);
  for (const [width, height] of [[180, 400], [700, 250], [800, 600], [300, 180]]) {
    const fitted = fitExportPreview(width, height);
    assert.ok(fitted.width <= width + 1e-9);
    assert.ok(fitted.height <= height + 1e-9);
    assert.ok(Math.abs(fitted.width / fitted.height - 3508 / 2480) < 1e-9);
  }
});
test('iOSのポイント変換とAndroidの出力ピクセルを区別する', () => {
  for (const ratio of [1, 2, 3]) {
    const ios = exportCaptureSize('ios', ratio);
    assert.equal(ios.width * ratio, 3508);
    assert.equal(ios.height * ratio, 2480);
    assert.deepEqual(exportCaptureSize('android', ratio), A4_EXPORT_SIZE);
  }
  assert.throws(() => exportCaptureSize('ios', 0));
});
test('回転中の0サイズや無効寸法は描画領域として使わない', () => {
  for (const size of [0, -1, NaN, Infinity]) {
    assert.deepEqual(fitExportPreview(size, 100), { width: 0, height: 0 });
    assert.deepEqual(fitExportPreview(100, size), { width: 0, height: 0 });
  }
});
