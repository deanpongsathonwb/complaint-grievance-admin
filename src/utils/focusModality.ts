let lastInputWasKeyboard = false;
let initialized = false;

export function initFocusModalityTracker(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener(
    'pointerdown',
    () => {
      lastInputWasKeyboard = false;
    },
    { capture: true, passive: true }
  );

  window.addEventListener(
    'keydown',
    (e) => {
      if (
        e.key === 'Tab' ||
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key.startsWith('Arrow')
      ) {
        lastInputWasKeyboard = true;
      }
    },
    { capture: true, passive: true }
  );
}

export function isKeyboardModality(): boolean {
  return lastInputWasKeyboard;
}
