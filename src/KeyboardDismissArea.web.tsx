import type { ReactElement } from 'react';
import { Keyboard, View } from 'react-native';

export function KeyboardDismissArea({ children }: { children: ReactElement }) {
  return <View style={{ flex: 1 }} onStartShouldSetResponderCapture={event => {
    const target = event.target as unknown;
    // The browser bubbles input clicks too: never dismiss an input that the
    // same tap is trying to focus, or intercept buttons / Web-page links.
    if (target instanceof HTMLElement && !target.closest('input, textarea, button, [role="button"], a')) {
      Keyboard.dismiss();
    }
    return false;
  }}>{children}</View>;
}
