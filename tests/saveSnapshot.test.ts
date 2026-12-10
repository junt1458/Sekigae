import assert from 'node:assert/strict';
import test from 'node:test';
import { createSettings, draw, SavedData } from '../src/model';
import { saveSnapshot } from '../src/saveSnapshot';

test('保存待ちの間に編集・抽選した新しい状態を古い保存内容で上書きしない', async () => {
  const snapshot = createSettings(2, 0);
  let current = snapshot;
  let result: (string | null)[] | null = null;
  let release!: () => void;
  let written: SavedData | undefined;
  const pending = saveSnapshot(snapshot, result, data => {
    written = data;
    return new Promise<void>(resolve => { release = resolve; });
  }, update => { current = update(current); }, update => { result = update(result); });
  const edited = { ...snapshot, people: snapshot.people.map(p => ({ ...p, name: '変更後' })) };
  current = edited;
  const newerResult = draw(edited);
  result = newerResult;
  release();
  await pending;
  assert.equal(current, edited);
  assert.equal(result, newerResult);
  assert.equal(written!.settings.people[0].name, '1番');
});

test('保存中に編集がなければ保存した名前の正規化を画面にも反映する', async () => {
  const snapshot = createSettings(1, 0);
  snapshot.people[0].name = '  ';
  let current = snapshot;
  let result: (string | null)[] | null = null;
  const saved = await saveSnapshot(snapshot, result, async () => {},
    update => { current = update(current); }, update => { result = update(result); });
  assert.equal(current, saved.settings);
  assert.equal(current.people[0].name, '1番');
  assert.equal(result, null);
});

test('保存失敗時には現在の画面も保存済み扱いへ変更しない', async () => {
  const snapshot = createSettings(1, 0);
  await assert.rejects(saveSnapshot(snapshot, null, async () => { throw new Error('write failed'); },
    () => assert.fail('must not update'), () => assert.fail('must not update')), /write failed/);
});
