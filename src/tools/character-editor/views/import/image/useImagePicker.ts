/**
 * The image import view's picker: the pick under way, and the clicks on the
 * source image that advance it. What each click settles is `advancePicker`'s.
 */
"use client";

import { useCallback, useState } from "react";
import {
  advancePicker,
  IDLE_PICKER,
  startedPicker,
  type PickerMode,
  type PickerOutcome,
  type PickerPoint,
  type PickerState,
} from "@/tools/character-editor/lib/import/imagePicker";

export interface UseImagePickerOptions {
  /** Import options a click settled. */
  onOptions: (options: NonNullable<PickerOutcome["options"]>) => void;
  /** Where the alignment lines now start. */
  onGridLineOffset: (point: PickerPoint) => void;
}

export function useImagePicker({ onOptions, onGridLineOffset }: UseImagePickerOptions) {
  const [picker, setPicker] = useState<PickerState>(IDLE_PICKER);

  const startPicker = useCallback((mode: PickerMode) => {
    setPicker(startedPicker(mode));
  }, []);

  const cancelPicker = useCallback(() => {
    setPicker(IDLE_PICKER);
  }, []);

  /** A click on the scrolling box the source image is shown in. */
  const handleImageClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!picker.mode) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const x = Math.round(e.clientX - rect.left + e.currentTarget.scrollLeft);
      const y = Math.round(e.clientY - rect.top + e.currentTarget.scrollTop);

      const outcome = advancePicker(picker, { x, y });
      if (outcome.options) onOptions(outcome.options);
      if (outcome.gridLineOffset) onGridLineOffset(outcome.gridLineOffset);
      setPicker(outcome.picker);
    },
    [picker, onOptions, onGridLineOffset],
  );

  return { picker, startPicker, cancelPicker, handleImageClick };
}
