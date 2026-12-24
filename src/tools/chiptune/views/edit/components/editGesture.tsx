/**
 * One undo step for one gesture.
 *
 * A fader dragged from one end to the other is fifty edits, and a macro
 * painted across is one per step: each made a history entry of its own. The
 * history holds a hundred, so a single sweep pushed out the steps that could
 * have taken back a deleted clip.
 *
 * The page provides what opens and closes a batch in its history. A control
 * opens it when a pointer or a key goes down on it and closes it when that
 * comes up — wherever the pointer is by then, which is why the release is
 * heard on the window.
 *
 * @module tools/chiptune/views/edit/components/editGesture
 */
"use client";

import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { Slider, type SliderProps } from "@/core/components/Slider";
import { useLatest } from "@/core/hooks/useLatest";

export interface EditGesture {
  start: () => void;
  end: () => void;
}

const EditGestureContext = createContext<EditGesture | null>(null);

/** Wraps the controls whose gestures the page's history should take as one step each. */
export const EditGestureProvider = EditGestureContext.Provider;

/** `start` and `end` for a control's handlers. Without a provider they do nothing. */
export function useEditGesture(): EditGesture {
  const provided = useContext(EditGestureContext);
  // The page's functions change as its history does; a gesture ends with the ones current then.
  const latest = useLatest(provided);

  const open = useRef(false);

  const gesture = useMemo<EditGesture>(() => {
    function end() {
      if (!open.current) return;
      open.current = false;
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      latest.current?.end();
    }
    function start() {
      if (open.current) return;
      open.current = true;
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      latest.current?.start();
    }
    return { start, end };
    // The ref is the same one for the life of the component; listed because the lint cannot know that of a hook's.
  }, [latest]);

  // A control that goes away mid-gesture closes it.
  useEffect(() => gesture.end, [gesture]);

  return gesture;
}

/**
 * A slider whose whole drag, or whole held key, is one gesture.
 *
 * The extra handlers reach the range input itself, which is where the core
 * slider puts every prop it does not name.
 */
export function BatchedSlider(props: SliderProps) {
  const { start, end } = useEditGesture();
  return <Slider {...props} onPointerDown={start} onKeyDown={start} onKeyUp={end} onBlur={end} />;
}
