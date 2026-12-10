import assert from 'node:assert/strict';
import test from 'node:test';
import { convertLegacy, legacySeatIndex } from '../src/legacy/convert';
import { DATA_KEY, MIGRATION_KEY, migrateLegacy } from '../src/legacy/migrate';
import { buildSavedData, createSettings, draw, LEGACY_SEAT_COUNT as LIMIT, parseSaved, resizeArrangement } from '../src/model';
import { androidFixture, iosFixture } from './fixtures/legacy';

class MemoryStorage {
  values = new Map<string, string>();
  async getItem(key: string) { return this.values.get(key) ?? null; }
  async setItem(key: string, value: string) { this.values.set(key, value); }
}
const converted = (fixture: unknown) => convertLegacy(JSON.stringify(fixture))!;

test('寸法なしの共通版v1/v2を6×8へ補完し、明示保存後にv4を再読込する', async () => {
  for (const version of [1, 2]) {
    const storage = new MemoryStorage();
    const { columns: _columns, rows: _rows, ...settings } = createSettings(2, 2);
    if (version === 2) settings.seats[0].gender = 'any';
    const raw = JSON.stringify({ version, settings, result: null });
    await storage.setItem(DATA_KEY, raw);
    const first = await migrateLegacy(storage, async () => { throw new Error('must not import legacy'); });
    assert.ok(first.saved);
    assert.equal(first.saved.settings.columns, 6);
    assert.equal(first.saved.settings.rows, 8);
    assert.equal(await storage.getItem(DATA_KEY), raw);
    const resized = resizeArrangement(first.saved.settings, null, 8, 6);
    const saved = buildSavedData(resized.settings, resized.result);
    assert.equal(saved.version, 4);
    await storage.setItem(DATA_KEY, JSON.stringify(saved));
    const second = await migrateLegacy(storage, async () => { throw new Error('must not import legacy'); });
    assert.deepEqual(second.saved, saved);
    for (const broken of [
      { ...saved, settings: { ...saved.settings, rows: 0 } },
      { ...saved, settings: { ...saved.settings, columns: 13 } },
      { ...saved, settings: { ...saved.settings, rows: 7 } },
    ]) assert.throws(() => parseSaved(JSON.stringify(broken)));
  }
});

test('v3の可変配置を保持してv4へ保存でき、旧形式の人数上限は変更しない', async () => {
  const settings = createSettings(24, 24, 8, 6);
  const old = { version: 3, settings, result: draw(settings) };
  const storage = new MemoryStorage();
  await storage.setItem(DATA_KEY, JSON.stringify(old));
  const restored = await migrateLegacy(storage, async () => { throw new Error('must not import legacy'); });
  assert.deepEqual(restored.saved, old);
  const saved = buildSavedData(restored.saved!.settings, restored.saved!.result);
  assert.equal(saved.version, 4);
  const large = buildSavedData(createSettings(144, 0), null);
  assert.equal(parseSaved(JSON.stringify(large)).settings.people.length, 144);
  assert.throws(() => parseSaved(JSON.stringify({ ...large, version: 3 })));
});

test('iOSの人数・名前・回転・配置を変換し、右から左の席番号を補正する', () => {
  const fixture = iosFixture();
  const data = converted(fixture);
  assert.equal(data.settings.people.length, 4);
  assert.equal(data.settings.people[0].name, '太郎');
  assert.equal(data.settings.people[3].name, '名前§dad§を含む');
  assert.equal(data.settings.colored, true);
  assert.equal(data.settings.rotated, true);
  assert.deepEqual(data.settings.seats.flatMap((s, i) => s.enabled ? [i] : []), [7, 32, 40, 47]);
  assert.equal(data.settings.previous[40], 'man-1');
  assert.equal(data.settings.previous[47], 'man-2');
  assert.equal(data.settings.previous[32], 'woman-1');
  assert.equal(data.settings.previous[7], 'woman-2');
  assert.deepEqual(data.result, data.settings.previous);
  assert.ok(data.settings.seats.every(s => s.fixed === null));
  assert.deepEqual(fixture, iosFixture());
});
test('Androidの順不同StringSetと区切り文字入りの名前を復元する', () => {
  const data = converted(androidFixture());
  assert.deepEqual(data.settings.people.map(p => p.name), ['太郎', '次郎', '花子', '名前§dad§を含む']);
  assert.equal(data.settings.rotated, false);
  assert.equal(data.settings.colored, false);
  assert.deepEqual(data.settings.seats.flatMap((s, i) => s.enabled ? [i] : []), [0, 8, 16, 47]);
  assert.equal(data.settings.previous[0], 'man-1');
  assert.equal(data.settings.previous[8], 'man-2');
  assert.equal(data.settings.previous[16], 'woman-1');
  assert.equal(data.settings.previous[47], 'woman-2');
  assert.deepEqual(data.result, data.settings.previous);
  assert.equal(new Set(draw(data.settings).filter(Boolean)).size, 4);
});
test('両OSの席番号変換は全48席で一対一', () => {
  for (const platform of ['ios', 'android'] as const) {
    const indices = Array.from({ length: LIMIT }, (_, i) => legacySeatIndex(platform, i));
    assert.deepEqual([...indices].sort((a, b) => a - b), Array.from({ length: LIMIT }, (_, i) => i));
  }
});
test('Swift固定席画面が追記した余分な男女配列を読み取る', () => {
  const fixture = iosFixture();
  const expected = converted(fixture);
  fixture.values.M_W.push(...Array<boolean>(LIMIT).fill(true));
  assert.deepEqual(converted(fixture), expected);
});
test('旧版に保存されなかった抽選結果・固定席は捏造しない', () => {
  const fixture = iosFixture();
  fixture.values.B_D.fill(-1);
  const data = converted(fixture);
  assert.equal(data.result, null);
  assert.ok(data.settings.previous.every(id => id === null));
  assert.ok(data.settings.seats.every(s => s.fixed === null));
});
test('過去の人数変更でいなくなった人物IDは前回情報から除外する', () => {
  const fixture = iosFixture();
  fixture.values.B_D[0] = 40;
  const data = converted(fixture);
  assert.equal(data.settings.previous[40], null);
  assert.equal(data.result, null);
});
test('初期化だけされた設定と旧版で削除済みの設定は移行しない', () => {
  assert.equal(converted({ platform: 'ios', values: { B_D: Array(LIMIT).fill(-1) } }), null);
  assert.equal(converted({ platform: 'android', values: { maxcount: 0, man: 0, woman: 0 } }), null);
  const fixture = iosFixture();
  fixture.values.Max = 0;
  assert.equal(converted(fixture), null);
});
test('破損・重複・不正な人数・不正な配置を拒否する', () => {
  const fixtures: unknown[] = [null, {}, { platform: 'other', values: {} }];
  const badCount = iosFixture(); badCount.values.Man = 3; fixtures.push(badCount);
  const badLayout = iosFixture(); badLayout.values.Status[1] = true; fixtures.push(badLayout);
  const badGender = iosFixture(); badGender.values.M_W[0] = false; fixtures.push(badGender);
  const badPerson = iosFixture(); badPerson.values.P_D[1][4] = '0'; fixtures.push(badPerson);
  const badSet = androidFixture(); badSet.values.sekistatus[0] = badSet.values.sekistatus[1]; fixtures.push(badSet);
  const missingSeat = androidFixture(); missingSeat.values.m_wstatus.pop(); fixtures.push(missingSeat);
  const badPrevious = iosFixture(); badPrevious.values.B_D[0] = -2; fixtures.push(badPrevious);
  for (const fixture of fixtures) assert.throws(() => converted(fixture));
});
test('48人・全員同性の旧版データを移行できる', () => {
  const fixture = iosFixture();
  fixture.values.Max = 48; fixture.values.Man = 0; fixture.values.Woman = 48;
  fixture.values.Status.fill(true); fixture.values.M_W.fill(false);
  fixture.values.P_D = Array.from({ length: LIMIT }, (_, i) => ['false', '-1', `${i + 1}番`, `${i + 1}`, `${i}`]);
  fixture.values.B_D = Array.from({ length: LIMIT }, (_, i) => i);
  assert.equal(converted(fixture).settings.people.length, 48);
});
test('移行は一度だけ実行し、保存後のデータを再読込できる', async () => {
  const storage = new MemoryStorage();
  const raw = JSON.stringify(androidFixture());
  let reads = 0;
  const read = async () => { reads++; return raw; };
  const first = await migrateLegacy(storage, read);
  assert.equal(first.status, 'migrated');
  assert.deepEqual(parseSaved(storage.values.get(DATA_KEY)!), first.saved);
  const second = await migrateLegacy(storage, read);
  assert.equal(second.status, 'existing');
  assert.deepEqual(second.saved, first.saved);
  assert.equal(reads, 1);
});
test('共通版の保存がある場合は旧版で上書きしない', async () => {
  const storage = new MemoryStorage();
  const current = JSON.stringify({ version: 1, settings: createSettings(1, 0), result: null });
  storage.values.set(DATA_KEY, current);
  const result = await migrateLegacy(storage, async () => { throw new Error('must not read legacy'); });
  assert.equal(result.status, 'existing');
  assert.equal(storage.values.get(DATA_KEY), current);
});
test('旧版読取失敗と変換失敗では完了扱いにせず再試行できる', async () => {
  const storage = new MemoryStorage();
  await assert.rejects(migrateLegacy(storage, async () => { throw new Error('native read failed'); }));
  assert.equal(storage.values.size, 0);
  await assert.rejects(migrateLegacy(storage, async () => '{}'));
  assert.equal(storage.values.size, 0);
  assert.equal((await migrateLegacy(storage, async () => JSON.stringify(iosFixture()))).status, 'migrated');
});
test('保存失敗では完了マーカーを書かず、次回再試行できる', async () => {
  const storage = new MemoryStorage();
  const failing = { getItem: storage.getItem.bind(storage), setItem: async () => { throw new Error('disk full'); } };
  const read = async () => JSON.stringify(iosFixture());
  await assert.rejects(migrateLegacy(failing, read));
  assert.equal(storage.values.size, 0);
  assert.equal((await migrateLegacy(storage, read)).status, 'migrated');
});
test('書込後の確認読取が一致しなければ完了にしない', async () => {
  const storage = new MemoryStorage();
  const failing = { getItem: async () => null, setItem: storage.setItem.bind(storage) };
  await assert.rejects(migrateLegacy(failing, async () => JSON.stringify(iosFixture())));
  assert.equal(storage.values.has(MIGRATION_KEY), false);
});
test('データ保存後・完了記録前に失敗しても再移行せず復元する', async () => {
  const storage = new MemoryStorage();
  const failing = {
    getItem: storage.getItem.bind(storage),
    setItem: async (key: string, value: string) => {
      if (key === MIGRATION_KEY) throw new Error('marker write failed');
      await storage.setItem(key, value);
    },
  };
  await assert.rejects(migrateLegacy(failing, async () => JSON.stringify(androidFixture())));
  assert.equal(storage.values.has(DATA_KEY), true);
  const next = await migrateLegacy(storage, async () => { throw new Error('must not import twice'); });
  assert.equal(next.status, 'existing');
});
test('削除済みデータは旧版が残っていても復活しない', async () => {
  const storage = new MemoryStorage();
  storage.values.set(MIGRATION_KEY, 'deleted');
  assert.equal((await migrateLegacy(storage, async () => { throw new Error('must not read deleted legacy'); })).status, 'skipped');
});
test('新規インストールは初期化済みを記録し、毎回ネイティブを読まない', async () => {
  const storage = new MemoryStorage();
  assert.equal((await migrateLegacy(storage, async () => null)).status, 'none');
  assert.equal(storage.values.has(DATA_KEY), false);
  assert.equal((await migrateLegacy(storage, async () => { throw new Error('already checked'); })).status, 'skipped');
});
test('共通版データが破損していても旧版で勝手に上書きしない', async () => {
  const storage = new MemoryStorage();
  storage.values.set(DATA_KEY, '{}');
  await assert.rejects(migrateLegacy(storage, async () => JSON.stringify(androidFixture())));
  assert.equal(storage.values.get(DATA_KEY), '{}');
});
test('Expo Goでは移行完了を記録せず、ネイティブビルドで後から移行できる', async () => {
  const storage = new MemoryStorage();
  assert.equal((await migrateLegacy(storage, async () => undefined)).status, 'skipped');
  assert.equal(storage.values.size, 0);
  assert.equal((await migrateLegacy(storage, async () => JSON.stringify(androidFixture()))).status, 'migrated');
});
