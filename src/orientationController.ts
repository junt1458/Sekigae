import { OrientationPolicy } from './orientationPolicy';

type NativeState = { policy: OrientationPolicy | 'other'; portrait: boolean };
export function createOrientationController(
  currentPolicy: () => OrientationPolicy,
  readNative: () => Promise<NativeState>,
  apply: (policy: OrientationPolicy) => Promise<void>,
  onError: (error: unknown) => void,
) {
  let active = true;
  let queue = Promise.resolve();
  return {
    update(force = false) {
      queue = queue.then(async () => {
        if (!active) return;
        const policy = currentPolicy();
        const native = await readNative();
        if (!active || currentPolicy() !== policy) return;
        if (force || native.policy !== policy || (policy === 'landscape' && native.portrait)) {
          await apply(policy);
        }
      }).catch(onError);
      return queue;
    },
    stop() { active = false; },
  };
}
