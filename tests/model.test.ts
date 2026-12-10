import assert from 'node:assert/strict';
import test from 'node:test';
import { createSettings, draw, LIMIT, parseSaved, Settings, validate } from '../src/model';

function checkAssignment(settings: Settings, result: (string | null)[]) {
  assert.equal(result.length, settings.seats.length);
  assert.equal(new Set(result.filter(Boolean)).size, settings.people.length);
  for (let i = 0; i < settings.seats.length; i++) {
    const seat = settings.seats[i];
    if (!seat.enabled) assert.equal(result[i], null);
    else {
      assert.equal(settings.people.find(p => p.id === result[i])?.gender, seat.gender);
      if (seat.fixed) assert.equal(result[i], seat.fixed);
    }
  }
}

test('人数は1〜144人・整数のみ', () => {
  for (const [m, w] of [[0, 0], [-1, 2], [LIMIT + 1, 0], [1.5, 2], [NaN, 1]]) {
    assert.throws(() => createSettings(m, w));
  }
  assert.equal(createSettings(0, 48).people.length, 48);
  assert.equal(createSettings(0, LIMIT).people.length, LIMIT);
});
test('すべての人数構成で重複なく男女の条件を満たす', () => {
  for (let count = 1; count <= LIMIT; count++) {
    for (let men = 0; men <= count; men++) {
      const settings = createSettings(men, count - men);
      const first = draw(settings);
      checkAssignment(settings, first);
      settings.previous = first;
      const second = draw(settings);
      checkAssignment(settings, second);
      for (let i = 0; i < settings.seats.length; i++) {
        const groupSize = settings.seats[i].gender === 'man' ? men : count - men;
        if (settings.seats[i].enabled && groupSize > 1) assert.notEqual(first[i], second[i]);
      }
    }
  }
});
test('固定席は維持し、それ以外は前回と異なる席にする', () => {
  const settings = createSettings(4, 4);
  settings.previous = draw(settings);
  settings.seats[0].fixed = settings.previous[0];
  settings.seats[4].fixed = settings.previous[4];
  const result = draw(settings);
  checkAssignment(settings, result);
  for (let i = 0; i < 8; i++) {
    if (!settings.seats[i].fixed) assert.notEqual(result[i], settings.previous[i]);
  }
});
test('全員固定でも抽選できる', () => {
  const settings = createSettings(2, 2);
  settings.seats.slice(0, 4).forEach((s, i) => { s.fixed = settings.people[i].id; });
  checkAssignment(settings, draw(settings));
});
test('変更できる席が1つしかない場合にも終了する', () => {
  const settings = createSettings(2, 0);
  settings.previous = draw(settings);
  settings.seats[0].fixed = settings.previous[0];
  checkAssignment(settings, draw(settings));
});
test('穴のあいた席配置に対応する', () => {
  const settings = createSettings(2, 0);
  settings.seats[0].enabled = false;
  settings.seats[47] = { enabled: true, gender: 'man', fixed: null };
  checkAssignment(settings, draw(settings));
});
test('不正な席数・男女数・固定席は抽選前に拒否する', () => {
  const settings = createSettings(2, 2);
  settings.seats[0].enabled = false;
  assert.ok(validate(settings));
  assert.throws(() => draw(settings));
  settings.seats[0].enabled = true;
  settings.seats[0].gender = 'woman';
  assert.ok(validate(settings));
  settings.seats[0].gender = 'man';
  settings.seats[0].fixed = 'woman-1';
  assert.ok(validate(settings));
  settings.seats[0].fixed = 'man-1';
  settings.seats[1].fixed = 'man-1';
  assert.ok(validate(settings));
});
test('保存データを復元でき、破損したデータは拒否する', () => {
  const settings = createSettings(10, 10);
  const saved = { version: 1, settings, result: draw(settings) };
  assert.deepEqual(parseSaved(JSON.stringify(saved)), saved);
  for (const raw of ['{}', 'null', '{', JSON.stringify({ ...saved, version: 99 }),
    JSON.stringify({ ...saved, result: [] }),
    JSON.stringify({ ...saved, settings: { ...settings, seats: [] } }),
    JSON.stringify({ ...saved, settings: { ...settings, people: [null] } })]) {
    assert.throws(() => parseSaved(raw));
  }
});
