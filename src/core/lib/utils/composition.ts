/**
 * Whether a key press belongs to text that is being composed.
 *
 * An input method (Japanese, Chinese, Korean and others) builds a word out of
 * several key presses, and Enter is how a candidate is chosen. That Enter is
 * the input method's, not the page's: a handler that takes it sends a
 * half-written message, or makes a tag of half a word.
 *
 * Two signs, because browsers differ. Chrome and Firefox mark the key press
 * `isComposing`. Safari ends the composition just before it and so leaves
 * that false, but gives the press the key code 229, as every browser does
 * for a key an input method has taken. Checking both is what MDN's page on
 * `keydown` recommends.
 */
export function isImeComposing(event: { nativeEvent?: { isComposing?: boolean }; isComposing?: boolean; keyCode?: number }): boolean {
  return (event.nativeEvent?.isComposing ?? event.isComposing ?? false) || event.keyCode === 229;
}
