"use client";

import type { JoystickSwitches } from "@/tools/ide/lib/core/emulator/components/peripherals/trs80-joystick";
import { holdJoystick } from "@/tools/ide/lib/peripheral-actions";
import { useJoystickStore } from "@/tools/ide/store/joystick-store";

/** Each switch of the stick: its name, what its button shows, and where it sits in the cross. */
const DIRECTIONS: { which: keyof JoystickSwitches; label: string; glyph: string; place: string }[] = [
  { which: "up", label: "Up", glyph: "▲", place: "col-start-2 row-start-1" },
  { which: "left", label: "Left", glyph: "◀", place: "col-start-1 row-start-2" },
  { which: "right", label: "Right", glyph: "▶", place: "col-start-3 row-start-2" },
  { which: "down", label: "Down", glyph: "▼", place: "col-start-2 row-start-3" },
];

/**
 * The machine's joystick, on screen: a button for each of its five switches,
 * held for as long as it is pressed. It shows what a gamepad or an agent
 * holds as well.
 */
export default function JoystickPanel() {
  const held = useJoystickStore((s) => s.held);

  const switchButton = (which: keyof JoystickSwitches, label: string, glyph: string, className: string) => {
    const hold = () => holdJoystick({ [which]: true });
    const letGo = () => holdJoystick({ [which]: false });
    const isKey = (key: string) => key === " " || key === "Enter";
    return (
      <button
        key={which}
        type="button"
        aria-label={label}
        aria-pressed={held[which]}
        onPointerDown={hold}
        onPointerUp={letGo}
        onPointerLeave={letGo}
        onPointerCancel={letGo}
        onBlur={letGo}
        onKeyDown={(e) => {
          if (!isKey(e.key)) return;
          e.preventDefault();
          if (!e.repeat) hold();
        }}
        onKeyUp={(e) => {
          if (isKey(e.key)) letGo();
        }}
        className={`flex items-center justify-center rounded border select-none touch-none text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-retro-cyan ${
          held[which] ? "bg-retro-cyan/30 border-retro-cyan text-text-primary" : "bg-retro-grid/30 border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50"
        } ${className}`}
      >
        {glyph}
      </button>
    );
  };

  return (
    <div className="h-full overflow-auto bg-retro-navy/50 p-3 text-xs">
      <div className="flex items-center gap-4">
        <div className="grid grid-cols-3 grid-rows-3 gap-1">
          {DIRECTIONS.map(({ which, label, glyph, place }) => switchButton(which, label, glyph, `h-9 w-9 ${place}`))}
        </div>
        {switchButton("fire", "Fire", "Fire", "h-12 w-16")}
      </div>
      <p className="mt-3 text-[10px] text-text-muted">
        Hold a button, or use a gamepad: its stick or direction pad, and any face button to fire. A program reads the stick at port 0.
      </p>
    </div>
  );
}
