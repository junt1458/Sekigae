import assert from 'node:assert/strict';
import test from 'node:test';
import { createSettings } from '../src/model';
import { exportLayout } from '../src/exportLayout';

test('同じ配置は48席の物理位置を保持し、中央と拡大は空の外周だけを省く', () => {
  const settings = createSettings(2, 2);
  const original = JSON.stringify(settings);
  const screen = exportLayout(settings.seats, 'screen', 600, 400);
  const center = exportLayout(settings.seats, 'center', 600, 400);
  const stretch = exportLayout(settings.seats, 'stretch', 600, 400);
  assert.equal(screen.rows.length, 8); assert.equal(screen.columns.length, 6);
  assert.deepEqual(center.rows, [0, 1, 2, 3]); assert.deepEqual(center.columns, [0]);
  assert.equal(center.width, 200); assert.equal(center.height, 400);
  assert.equal(stretch.width, 600); assert.equal(stretch.height, 400);
  assert.equal(JSON.stringify(settings), original);
});
test('中央の空席を詰めず、48人の場合は全方式で同じ範囲になる', () => {
  const settings = createSettings(24, 24);
  for (const mode of ['screen', 'center', 'stretch'] as const) {
    assert.deepEqual(exportLayout(settings.seats, mode, 600, 400), {
      rows: [0, 1, 2, 3, 4, 5, 6, 7], columns: [0, 1, 2, 3, 4, 5], width: 600, height: 400,
    });
  }
  settings.seats[1].enabled = false;
  assert.ok(exportLayout(settings.seats, 'center', 600, 400).rows.includes(1));
});
