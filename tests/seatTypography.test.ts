import assert from 'node:assert/strict';
import test from 'node:test';
import { fitSeatLabel, NAME_LINE_HEIGHT_RATIO, seatGridMetrics } from '../src/seatTypography';

test('1〜12行・列で隙間と教卓を引いた文字枠が席内に収まる', () => {
  for (const [width, height] of [[364, 252], [304, 350], [800, 600], [1169, 826]]) {
    for (let rows = 1; rows <= 12; rows++) {
      for (let columns = 1; columns <= 12; columns++) {
        const metrics = seatGridMetrics(width, height, rows, columns, Math.floor((columns - 1) / 2));
        assert.ok(metrics.textWidth >= 0 && metrics.textWidth <= metrics.cellWidth);
        assert.ok(metrics.textHeight >= 0 && metrics.textHeight <= metrics.cellHeight);
        for (const label of ['144番', '田中太郎', 'とても長い名前'.repeat(5), 'AlexandertheGreat']) {
          for (const fixed of [false, true]) {
            const availableHeight = Math.max(0, metrics.textHeight - (fixed ? metrics.markerHeight : 0));
            const fitted = fitSeatLabel(label, metrics.textWidth, availableHeight);
            assert.ok(fitted.width <= metrics.cellWidth);
            assert.ok(fitted.height <= availableHeight + 1e-9);
            assert.ok(fitted.fontSize > 0 && fitted.fontSize <= 16);
            assert.equal(fitted.lineHeight, fitted.fontSize * NAME_LINE_HEIGHT_RATIO);
          }
        }
      }
    }
  }
});
test('小型横画面では12×12まで3桁番号を6以上で表示でき、14×14では番号省略が必要', () => {
  for (const count of [8, 10, 12, 14, 16]) {
    const metrics = seatGridMetrics(364, 252, count, count, Math.floor((count - 1) / 2));
    const fitted = fitSeatLabel(`${count * count}番`, metrics.textWidth, metrics.textHeight);
    const required = (String(count * count).length * 0.72 + 1.08) * fitted.fontSize;
    assert.equal(required <= metrics.textWidth, count <= 12);
    if (count <= 12) assert.ok(fitted.fontSize >= 6);
  }
});
test('長い名前は2行を活用し、A4出力では画面用の最小文字サイズに縛られない', () => {
  const name = '長'.repeat(40);
  const screen = fitSeatLabel(name, 80, 50);
  const printed = fitSeatLabel(name, 80, 50, 1);
  assert.equal(printed.lines, 2);
  assert.ok(printed.fontSize < screen.fontSize);
  assert.ok(printed.fontSize * 1.08 * 20 <= 80 + 1e-9);
  assert.deepEqual(fitSeatLabel('1番', 60, 30).lines, 1);
});
test('測定前の0サイズでも無効な文字サイズをネイティブへ渡さない', () => {
  const metrics = seatGridMetrics(0, 0, 12, 12, 5);
  const text = fitSeatLabel('144番', metrics.textWidth, metrics.textHeight);
  assert.ok(Number.isFinite(text.fontSize) && text.fontSize > 0);
  assert.equal(text.height, 0);
});
