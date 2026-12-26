/**
 * A gamepad as the machine's joystick.
 *
 * @module tools/ide/lib/use-gamepad-joystick
 */
"use client";

import { useEffect } from "react";
import type { JoystickSwitches } from "@/tools/ide/lib/core/emulator/components/peripherals/trs80-joystick";
import { holdJoystick } from "@/tools/ide/lib/peripheral-actions";
import { RELEASED } from "@/tools/ide/store/joystick-store";

/** How far a stick is pushed before it counts: half its travel. */
const PUSHED = 0.5;

/**
 * What a gamepad holds, as the five switches of a joystick: its left stick or
 * its direction pad, and any of the four face buttons for fire. The buttons
 * are numbered as the browser's standard layout numbers them.
 */
export function gamepadReading(pad: Gamepad): JoystickSwitches {
  const [x = 0, y = 0] = pad.axes;
  const pressed = (index: number) => pad.buttons[index]?.pressed ?? false;
  return {
    up: y < -PUSHED || pressed(12),
    down: y > PUSHED || pressed(13),
    left: x < -PUSHED || pressed(14),
    right: x > PUSHED || pressed(15),
    fire: [0, 1, 2, 3].some(pressed),
  };
}

/**
 * While `active`, hold the machine's joystick as the first connected gamepad
 * is held. A browser reports a gamepad only once one of its buttons has been
 * pressed, and one with no gamepads does nothing here.
 */
export function useGamepadJoystick(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator.getGamepads !== "function") return;
    let frame = 0;
    // Only a change in what the gamepad holds moves the stick. A pad at rest
    // reads "nothing held" at every frame, and would let go of what the
    // on-screen stick holds.
    let last = JSON.stringify(RELEASED);
    const poll = () => {
      const pad = [...navigator.getGamepads()].find((candidate) => candidate?.connected);
      if (pad) {
        const reading = gamepadReading(pad);
        const now = JSON.stringify(reading);
        if (now !== last) {
          last = now;
          holdJoystick(reading);
        }
      }
      frame = requestAnimationFrame(poll);
    };
    frame = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(frame);
  }, [active]);
}
