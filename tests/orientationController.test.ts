import assert from 'node:assert/strict';
import test from 'node:test';
import { createOrientationController } from '../src/orientationController';
import type { OrientationPolicy } from '../src/orientationPolicy';

test('開く→閉じる→OSの固定解除後にも横固定を再適用する', async () => {
  let policy: OrientationPolicy = 'landscape';
  let native: { policy: OrientationPolicy; portrait: boolean } = { policy: 'adaptive', portrait: true };
  const calls: OrientationPolicy[] = [];
  const controller = createOrientationController(() => policy, async () => native, async next => {
    calls.push(next); native = { policy: next, portrait: false };
  }, error => { throw error; });
  await controller.update();
  policy = 'adaptive'; await controller.update(true);
  policy = 'landscape'; await controller.update(true);
  native = { policy: 'adaptive', portrait: true }; await controller.update();
  native = { policy: 'landscape', portrait: true }; await controller.update();
  assert.deepEqual(calls, ['landscape', 'adaptive', 'landscape', 'landscape', 'landscape']);
  await controller.update();
  assert.equal(calls.length, 5);
});
test('ネイティブ応答待ちに開閉が変わったら古い向きを適用しない', async () => {
  let policy: OrientationPolicy = 'adaptive';
  let release: (() => void) | undefined;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const calls: OrientationPolicy[] = [];
  const controller = createOrientationController(() => policy, async () => {
    await gate; return { policy: 'adaptive', portrait: true };
  }, async next => { calls.push(next); }, error => { throw error; });
  const first = controller.update(true);
  await Promise.resolve();
  policy = 'landscape';
  const second = controller.update();
  release!();
  await first; await second;
  assert.deepEqual(calls, ['landscape']);
  controller.stop();
  await controller.update(true);
  assert.equal(calls.length, 1);
});
test('OSに拒否されても後続イベントで再試行する', async () => {
  let attempts = 0, errors = 0;
  const controller = createOrientationController(() => 'landscape',
    async () => ({ policy: 'adaptive', portrait: true }),
    async () => { if (++attempts === 1) throw new Error('denied'); },
    () => { errors++; });
  await controller.update(); await controller.update();
  assert.equal(attempts, 2); assert.equal(errors, 1);
});
test('開いたときにOSに残っている縦固定も解除する', async () => {
  const calls: OrientationPolicy[] = [];
  const controller = createOrientationController(() => 'adaptive',
    async () => ({ policy: 'other', portrait: true }),
    async next => { calls.push(next); }, error => { throw error; });
  await controller.update();
  assert.deepEqual(calls, ['adaptive']);
});
