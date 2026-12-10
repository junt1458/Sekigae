type KeyboardEvents = {
  addListener: (
    event: 'keyboardWillShow' | 'keyboardDidShow' | 'keyboardDidHide',
    listener: () => void,
  ) => { remove: () => void };
};

// Hide screen-completion actions before the iOS keyboard animates in.
// Restore them only after dismissal, not when switching between inputs.
export function observeKeyboardVisibility(keyboard: KeyboardEvents, platform: string, onChange: (visible: boolean) => void) {
  const show = keyboard.addListener(platform === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => onChange(true));
  const hide = keyboard.addListener('keyboardDidHide', () => onChange(false));
  return () => { show.remove(); hide.remove(); };
}
