import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSavedData, createSettings, draw, fitGridToPeople, isValidResult, LIMIT, parseSaved, resizeArrangement, validate } from '../src/model';
import { exportLayout } from '../src/exportLayout';

test('1〜12行・列の全組合せで人数上限144を保持し、重複なく抽選できる', () => {
  for (let columns = 1; columns <= 12; columns++) {
    for (let rows = 1; rows <= 12; rows++) {
      const count = Math.min(LIMIT, columns * rows);
      const settings = createSettings(Math.floor(count / 2), count - Math.floor(count / 2), columns, rows);
      const result = draw(settings);
      assert.equal(result.length, columns * rows);
      assert.equal(validate(settings), null);
      assert.ok(isValidResult(settings, result));
      assert.deepEqual(parseSaved(JSON.stringify(buildSavedData(settings, result))).settings.seats, settings.seats);
    }
  }
  for (const size of [0, 13, 2.5, NaN]) assert.throws(() => createSettings(1, 1, size, 8));
  assert.throws(() => createSettings(1, 1, 1, 1));
  assert.throws(() => createSettings(LIMIT, 1, 12, 12));
});
test('拡張しても固定席と実際の履歴・結果の物理位置を維持する', () => {
  const settings = createSettings(10, 10);
  settings.seats[17].fixed = 'woman-1'; // 3列目(index 2)、2行目(index 1)
  const result = draw(settings);
  const original = JSON.stringify(settings);
  const next = resizeArrangement(settings, result, 7, 9);
  assert.equal(next.settings.seats.length, 63);
  assert.equal(next.settings.seats[19].fixed, 'woman-1');
  assert.equal(next.settings.previous[19], result[17]);
  assert.equal(next.result![19], result[17]);
  assert.equal(next.movedSeats, 0);
  assert.equal(next.settings.seats[8].enabled, false);
  assert.equal(next.settings.previous[8], null);
  assert.equal(JSON.stringify(settings), original);
});
test('縮小時は未固定の使用席のみ空きへ移動し、履歴を移動先へ捏造しない', () => {
  const settings = createSettings(10, 10);
  const result = draw(settings);
  const original = JSON.stringify(settings);
  const next = resizeArrangement(settings, result, 6, 7);
  assert.equal(next.movedSeats, 2);
  assert.equal(next.settings.seats.filter(seat => seat.enabled).length, 20);
  assert.equal(validate(next.settings), null);
  assert.equal(next.result, null);
  assert.equal(next.settings.previous[18], null);
  assert.ok(isValidResult(next.settings, draw(next.settings)));
  assert.equal(JSON.stringify(settings), original);
});
test('範囲外になる固定席・人数不足の変更は拒否し、既存設定を壊さない', () => {
  const settings = createSettings(2, 2);
  settings.seats[0].enabled = false;
  settings.seats[47] = { enabled: true, gender: 'man', fixed: 'man-1' };
  const original = JSON.stringify(settings);
  assert.throws(() => resizeArrangement(settings, null, 5, 8), /固定/);
  assert.throws(() => resizeArrangement(settings, null, 1, 1), /人数/);
  assert.throws(() => resizeArrangement(settings, null, 13, 8), /1〜12/);
  assert.equal(JSON.stringify(settings), original);
});
test('人数変更で容量が不足するときだけ既存寸法を拡張する', () => {
  assert.deepEqual(fitGridToPeople(7, 7, 30), { columns: 7, rows: 7 });
  assert.deepEqual(fitGridToPeople(2, 2, 20), { columns: 2, rows: 10 });
  assert.deepEqual(fitGridToPeople(1, 1, 48), { columns: 4, rows: 12 });
  assert.deepEqual(fitGridToPeople(1, 1, LIMIT), { columns: 12, rows: 12 });
  assert.throws(() => fitGridToPeople(1, 1, LIMIT + 1));
});
test('可変グリッドでも3方式の書出し範囲が行・列の設定に追従する', () => {
  const settings = createSettings(24, 24, 12, 4);
  const layout = exportLayout(settings, 'screen', 3508, 2480);
  assert.equal(layout.rows.length, 4); assert.equal(layout.columns.length, 12);
  for (const mode of ['center', 'stretch'] as const) {
    assert.deepEqual(exportLayout(settings, mode, 3508, 2480), layout);
  }
  const small = createSettings(1, 1, 12, 4);
  assert.deepEqual(exportLayout(small, 'center', 3508, 2480).rows, [0, 1]);
});
