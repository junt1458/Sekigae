import { useEffect } from 'react';
import { AppState, Dimensions, Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as Hinge from 'expo-hinge';
import { foldPosture, orientationPolicy, OrientationPolicy } from './orientationPolicy';

export function useAdaptiveOrientation() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    let applied: OrientationPolicy | undefined;
    let hinge = Hinge.getHinge();
    let queue = Promise.resolve();
    function currentPolicy() {
      const { width, height } = Dimensions.get('screen');
      return orientationPolicy(width, height, foldPosture(hinge));
    }
    function update(force = false) {
      const policy = currentPolicy();
      if (!force && applied === policy) return;
      queue = queue.then(async () => {
        // Recheck after queued native calls: folding can race orientation changes.
        if (!active || (!force && applied === policy)) return;
        if (currentPolicy() !== policy) return;
        if (policy === 'landscape') {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        } else {
          await ScreenOrientation.unlockAsync();
        }
        applied = policy;
      }).catch(error => {
        // Some OS/window modes refuse orientation locks. Keep the responsive
        // layout usable, and permit retry on the next screen or app-state event.
        applied = undefined;
        if (__DEV__) console.warn('画面の向きを設定できませんでした。', error);
      });
    }
    update();
    const dimensions = Dimensions.addEventListener('change', () => update());
    const folding = Hinge.addHingeListener(event => {
      const previous = foldPosture(hinge);
      hinge = event.hinge;
      // Angle events can be frequent: only a policy/posture change needs work.
      if (foldPosture(hinge) !== previous) update();
    });
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') { hinge = Hinge.getHinge(); update(true); }
    });
    return () => { active = false; dimensions.remove(); folding.remove(); appState.remove(); };
  }, []);
}
