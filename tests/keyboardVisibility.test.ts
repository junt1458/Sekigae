import assert from 'node:assert/strict';
import test from 'node:test';
import { observeKeyboardVisibility } from '../src/keyboardVisibility';

for (const platform of ['ios', 'android']) {
  test(`${platform}: キーボード表示中は操作を隠し、閉じ終わってから戻す。購読も解除する`, () => {
    const listeners = new Map<string, () => void>();
    const changes: boolean[] = [];
    const dispose = observeKeyboardVisibility({
      addListener(event, listener) {
        listeners.set(event, listener);
        return { remove: () => { listeners.delete(event); } };
      },
    }, platform, visible => changes.push(visible));
    assert.deepEqual([...listeners.keys()], [platform === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', 'keyboardDidHide']);
    listeners.get(platform === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow')!();
    assert.deepEqual(changes, [true]);
    // Beginning dismissal must not bring the footer back above the keyboard.
    listeners.get('keyboardWillHide')?.();
    assert.deepEqual(changes, [true]);
    listeners.get('keyboardDidHide')!();
    assert.deepEqual(changes, [true, false]);
    dispose();
    assert.equal(listeners.size, 0);
  });
}
