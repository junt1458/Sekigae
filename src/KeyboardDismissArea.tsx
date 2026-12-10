import type { ReactElement } from 'react';
import { Keyboard, TouchableWithoutFeedback } from 'react-native';

export function KeyboardDismissArea({ children }: { children: ReactElement }) {
  return <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
    {children}
  </TouchableWithoutFeedback>;
}
