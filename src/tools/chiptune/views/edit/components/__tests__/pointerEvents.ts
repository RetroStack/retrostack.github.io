/**
 * Pointer-event support for jsdom.
 *
 * jsdom has neither `PointerEvent` nor pointer capture, so a fired
 * `pointerdown` arrives without `button`, `clientX` or `pointerId` — and every
 * handler in the editing surfaces returns at its first guard. Installing this
 * is what makes the arrangement and the piano roll testable at all.
 */
export function installPointerEvents(): void {
  if (!("PointerEvent" in window)) {
    class PointerEventStub extends MouseEvent {
      readonly pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    }
    Object.defineProperty(window, "PointerEvent", { configurable: true, value: PointerEventStub });
  }
  Element.prototype.setPointerCapture ??= function setPointerCapture() {};
  Element.prototype.releasePointerCapture ??= function releasePointerCapture() {};
}

/**
 * Give an element a real rect.
 *
 * jsdom reports every element as a zero-sized box at the origin, so a pointer
 * event's client coordinates would all resolve to row zero.
 */
export function stubRect(element: Element, left = 0, top = 0, width = 1000, height = 500): void {
  element.getBoundingClientRect = () =>
    ({
      left,
      top,
      right: left + width,
      bottom: top + height,
      width,
      height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
}
