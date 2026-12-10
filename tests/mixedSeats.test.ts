import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSavedData, createSettings, draw, LIMIT, nextSeatGender, parseSaved, seatAccepts, validate } from '../src/model';

test('席は男→女→どちらでも→男の順で切り替わる', () => {
  assert.equal(nextSeatGender('man'), 'woman');
  assert.equal(nextSeatGender('woman'), 'any');
  assert.equal(nextSeatGender('any'), 'man');
});
test('全席混合でも人数・一人一席・前回回避を満たす', () => {
  for (let count = 1; count <= LIMIT; count++) {
    for (const men of [0, Math.floor(count / 2), count]) {
      const settings = createSettings(men, count - men);
      settings.seats.forEach(seat => { seat.gender = 'any'; });
      const first = draw(settings);
      settings.previous = first;
      const second = draw(settings);
      assert.equal(new Set(second.filter(Boolean)).size, count);
      settings.seats.forEach((seat, index) => {
        if (seat.enabled) {
          assert.ok(settings.people.some(person => person.id === second[index]));
          if (count > 1) assert.notEqual(first[index], second[index]);
        } else assert.equal(second[index], null);
      });
    }
  }
});
test('混合席の固定は男女どちらも選べるが、専用席に必要な人を消費する固定は拒否', () => {
  const settings = createSettings(1, 1);
  settings.seats[1].gender = 'any';
  settings.seats[1].fixed = 'woman-1';
  assert.equal(validate(settings), null);
  assert.equal(draw(settings)[1], 'woman-1');
  settings.seats[1].fixed = 'man-1';
  assert.ok(validate(settings));
  assert.throws(() => draw(settings));
  settings.seats[0].gender = 'any';
  assert.equal(validate(settings), null);
  assert.equal(draw(settings)[1], 'man-1');
});
test('前回回避が不可能な場合にも指定席の性別・固定席は崩さない', () => {
  const settings = createSettings(2, 1);
  settings.seats[0].gender = 'woman';
  settings.seats[1].gender = 'any';
  settings.seats[2].gender = 'man';
  settings.previous = draw(settings);
  for (let attempt = 0; attempt < 30; attempt++) {
    const result = draw(settings);
    assert.equal(result[0], 'woman-1');
    assert.equal(new Set(result.filter(Boolean)).size, 3);
    settings.seats.forEach((seat, index) => {
      if (seat.enabled) assert.ok(seatAccepts(seat.gender, settings.people.find(p => p.id === result[index])!.gender));
    });
  }
});
test('v1/v2保存の混合席を読み込み、現行形式でも保存・再読込できる', () => {
  const settings = createSettings(2, 2);
  const old = { version: 1, settings, result: draw(settings) };
  assert.deepEqual(parseSaved(JSON.stringify(old)), old);
  settings.seats.forEach(seat => { seat.gender = 'any'; });
  const saved = buildSavedData(settings, draw(settings));
  assert.equal(saved.version, 4);
  assert.deepEqual(parseSaved(JSON.stringify(saved)), saved);
  const { columns: _columns, rows: _rows, ...oldSettings } = saved.settings;
  const v2 = parseSaved(JSON.stringify({ ...saved, version: 2, settings: oldSettings }));
  assert.deepEqual(v2.settings, saved.settings);
  assert.deepEqual(v2.result, saved.result);
  assert.throws(() => parseSaved(JSON.stringify({ ...saved, version: 1 })));
  assert.throws(() => parseSaved(JSON.stringify({ ...saved, settings: {
    ...settings, seats: settings.seats.map((seat, index) => index ? seat : { ...seat, gender: 'invalid' }),
  } })));
});
