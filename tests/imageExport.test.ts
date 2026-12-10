import assert from 'node:assert/strict';
import test from 'node:test';
import { writeResultImage } from '../src/imageExport';

function operations() {
  const calls: string[] = [];
  return { calls, ops: {
    requestPermission: async () => { calls.push('permission'); return true; },
    sharingAvailable: async () => { calls.push('available'); return true; },
    capture: async () => { calls.push('capture'); return 'file:///result.png'; },
    createAsset: async (uri: string) => { calls.push(`Asset.create:${uri}`); },
    share: async (uri: string) => { calls.push(`share:${uri}`); },
    release: (uri: string) => { calls.push(`release:${uri}`); },
  } };
}
test('写真保存は権限確認後にAsset.createの完了まで待ち、一時画像を解放する', async () => {
  const { calls, ops } = operations();
  await writeResultImage(false, ops);
  assert.deepEqual(calls, ['permission', 'capture', 'Asset.create:file:///result.png', 'release:file:///result.png']);
});
test('共有は写真権限を要求しない', async () => {
  const { calls, ops } = operations();
  await writeResultImage(true, ops);
  assert.deepEqual(calls, ['available', 'capture', 'share:file:///result.png', 'release:file:///result.png']);
});
test('拒否時は撮影せず、保存失敗を成功扱いせず、一時画像を解放する', async () => {
  const { calls, ops } = operations();
  ops.requestPermission = async () => false;
  await assert.rejects(writeResultImage(false, ops), /許可されていません/);
  assert.deepEqual(calls, []);
  ops.requestPermission = async () => true;
  ops.createAsset = async () => { throw new Error('disk full'); };
  await assert.rejects(writeResultImage(false, ops), /disk full/);
  assert.deepEqual(calls, ['capture', 'release:file:///result.png']);
});
