import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSavedData, createSettings, draw, parseSaved } from '../src/model';

test('抽選前に名前・固定席を保存でき、仮の結果や前回情報を作らない', () => {
  const settings = createSettings(2, 2);
  settings.people[0].name = '  太郎  ';
  settings.seats[0].fixed = settings.people[0].id;
  const original = JSON.stringify(settings);
  const saved = buildSavedData(settings, null);
  assert.equal(saved.result, null);
  assert.ok(saved.settings.previous.every(id => id === null));
  assert.equal(saved.settings.people[0].name, '太郎');
  assert.equal(saved.settings.seats[0].fixed, 'man-1');
  assert.deepEqual(parseSaved(JSON.stringify(saved)), saved);
  assert.equal(JSON.stringify(settings), original);
});
test('未抽選の設定保存でも、読み込んだ実際の前回情報は保持する', () => {
  const settings = createSettings(2, 2);
  settings.previous = draw(settings);
  const saved = buildSavedData(settings, null);
  assert.deepEqual(saved.settings.previous, settings.previous);
  assert.equal(saved.result, null);
});
test('既存の結果が編集後の固定席に合わなければ結果表示だけを未抽選にする', () => {
  const settings = createSettings(2, 2);
  const result = draw(settings);
  settings.seats[0].fixed = result[0] === 'man-1' ? 'man-2' : 'man-1';
  const saved = buildSavedData(settings, result);
  assert.equal(saved.result, null);
  assert.deepEqual(saved.settings.previous, result);
  assert.deepEqual(parseSaved(JSON.stringify(saved)), saved);
});
test('不正な配置は保存せず、正常な抽選結果はそのまま保存する', () => {
  const settings = createSettings(2, 2);
  const result = draw(settings);
  assert.deepEqual(buildSavedData(settings, result).result, result);
  settings.seats[0].enabled = false;
  assert.throws(() => buildSavedData(settings, null), /席/);
});
