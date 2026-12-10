import { useEffect } from 'react';
import { AppState, Dimensions, Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { orientationPolicy, OrientationPolicy } from './orientationPolicy';

export function useAdaptiveOrientation() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    let applied: OrientationPolicy | undefined;
    let queue = Promise.resolve();
    function update(force = false) {
      const { width, height } = Dimensions.get('screen');
      const policy = orientationPolicy(width, height);
      queue = queue.then(async () => {
        // Recheck after queued native calls: folding can race orientation changes.
        if (!active || (!force && applied === policy)) return;
        const current = Dimensions.get('screen');
        if (orientationPolicy(current.width, current.height) !== policy) return;
        if (policy === 'landscape') {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        } else {
          await ScreenOrientation.unlockAsync();
        }
        applied = policy;
      }).catch(() => {
        // Some OS/window modes refuse orientation locks. Keep the responsive
        // layout usable, and permit retry on the next screen or app-state event.
        applied = undefined;
      });
    }
    update();
    const dimensions = Dimensions.addEventListener('change', () => update());
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') update(true);
    });
    return () => { active = false; dimensions.remove(); appState.remove(); };
  }, []);
}
