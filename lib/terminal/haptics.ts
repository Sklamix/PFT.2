/**
 * Haptic feedback used to go through the Capacitor bridge of the retired
 * WebView app. The web terminal has no native bridge any more, so these are
 * deliberate no-ops kept as the single call site for chart interactions.
 */
export function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'light') {
  void style
}

export function hapticSelection() {}
