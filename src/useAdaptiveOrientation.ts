import { useEffect } from 'react';
import { AppState, Dimensions, Platform } from 'react-native';
import type { ScaledSize } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as Hinge from 'expo-hinge';
import { foldPosture, orientationPolicy } from './orientationPolicy';
import { createOrientationController } from './orientationController';

export function useAdaptiveOrientation() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let hinge = Hinge.getHinge();
    function currentPolicy() {
      const { width, height } = Dimensions.get('screen');
      return orientationPolicy(width, height, foldPosture(hinge));
    }
    const controller = createOrientationController(currentPolicy,
      async () => {
        const [lock, orientation] = await Promise.all([
          ScreenOrientation.getOrientationLockAsync(), ScreenOrientation.getOrientationAsync(),
        ]);
        return {
          policy: lock === ScreenOrientation.OrientationLock.LANDSCAPE ? 'landscape' :
            lock === ScreenOrientation.OrientationLock.DEFAULT ? 'adaptive' : 'other',
          portrait: orientation === ScreenOrientation.Orientation.PORTRAIT_UP ||
            orientation === ScreenOrientation.Orientation.PORTRAIT_DOWN,
        };
      },
      async policy => {
        if (policy === 'landscape') {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        } else {
          await ScreenOrientation.unlockAsync();
        }
      },
      error => {
        // Some OS/window modes refuse orientation locks. Keep the responsive
        // layout usable, and permit retry on the next screen or app-state event.
        if (__DEV__) console.warn('画面の向きを設定できませんでした。', error);
      });
    const update = (force = false) => { void controller.update(force); };
    update();
    const dimensions = Dimensions.addEventListener('change', (event: { window: ScaledSize }) => {
      // UIKit can report LANDSCAPE while RN still has a portrait window after
      // closing Duo. Reissue the geometry request rather than trusting that flag.
      update(currentPolicy() === 'landscape' && event.window.height > event.window.width);
    });
    const folding = Hinge.addHingeListener(event => {
      const previous = foldPosture(hinge);
      hinge = event.hinge;
      // Angle events can be frequent: only a policy/posture change needs work.
      if (foldPosture(hinge) !== previous) update(true);
    });
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') { hinge = Hinge.getHinge(); update(true); }
    });
    const orientation = ScreenOrientation.addOrientationChangeListener(() => update());
    return () => { controller.stop(); dimensions.remove(); folding.remove(); appState.remove(); orientation.remove(); };
  }, []);
}
