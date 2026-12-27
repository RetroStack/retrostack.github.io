"use client";

import { useEffect, useMemo, useState } from "react";
import { HOST_KEY_ROWS, type HostKey } from "@/tools/ide/lib/host-keyboard";
import { describeKeyboard } from "@/tools/ide/lib/keyboard-handler";
import { keyToHex } from "@/tools/ide/lib/keyboard-maps";
import { KEYPADS } from "@/tools/ide/lib/keypads";
import { isMachineKey } from "@/tools/ide/lib/shortcuts";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

/** A sixteen-key pad, for a trainer the keypad table has no layout for. */
const PLAIN_PAD = [["C", "D", "E", "F"], ["8", "9", "A", "B"], ["4", "5", "6", "7"], ["0", "1", "2", "3"]];

const CAP = "flex items-center justify-center rounded border font-mono select-none transition-colors";
const capTone = (taken: boolean, held: boolean) =>
  held && taken
    ? "bg-retro-cyan/20 border-retro-cyan text-text-primary"
    : held
      ? "bg-retro-grid/30 border-text-muted text-text-muted"
      : taken
        ? "bg-retro-grid/30 border-retro-grid/50 text-text-secondary"
        : "border-retro-grid/30 text-text-muted opacity-40";

/** A key held on the host: where it is, or - from a keyboard that does not say - what it types. */
const heldAt = (event: KeyboardEvent) => event.code || `key:${event.key.toLowerCase()}`;

/**
 * The keys held on the host that are the machine's to take: by where they
 * are, with what each typed when it went down. A key typed into the editor
 * or a dialog is not the machine's and is not held here. All of them are let
 * go when the window loses the keyboard, since their releases go elsewhere.
 */
function useHeldKeys(): ReadonlyMap<string, string> {
  const [held, setHeld] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (isMachineKey(event)) setHeld((before) => new Map(before).set(heldAt(event), event.key));
    };
    const up = (event: KeyboardEvent) =>
      setHeld((before) => {
        if (!before.has(heldAt(event))) return before;
        const after = new Map(before);
        after.delete(heldAt(event));
        return after;
      });
    const none = () => setHeld(new Map());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", none);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", none);
    };
  }, []);
  return held;
}

function HostCap({ hostKey, takes, held }: { hostKey: HostKey; takes: (key: string) => boolean; held: ReadonlyMap<string, string> }) {
  const plain = takes(hostKey.key);
  const withShift = hostKey.shifted !== undefined && takes(hostKey.shifted);
  const taken = plain || withShift;
  const isHeld = held.has(hostKey.code) || held.has(`key:${hostKey.key.toLowerCase()}`) || (hostKey.shifted !== undefined && held.has(`key:${hostKey.shifted}`));
  const width = hostKey.width ?? 1;
  return (
    <div
      data-code={hostKey.code}
      data-taken={taken}
      data-held={isHeld}
      className={`${CAP} relative h-7 text-[10px] ${capTone(taken, isHeld)}`}
      style={{ width: width * 28 + (width - 1) * 4 }}
    >
      {hostKey.shifted !== undefined && (
        <span data-taken={withShift} className={`absolute left-0.5 top-0 text-[8px] leading-tight ${withShift ? "" : "opacity-40"}`}>
          {hostKey.shifted}
        </span>
      )}
      <span data-taken={plain} className={plain || hostKey.shifted === undefined ? "" : "opacity-40"}>
        {hostKey.label ?? hostKey.key}
      </span>
    </div>
  );
}

/**
 * The Keyboard Map: the host's keyboard with the keys of it the loaded
 * machine takes, and the ones held now. A trainer is shown its own keypad
 * instead, of which the sixteen digits are typed from the host.
 */
export default function KeyboardMapPanel({ machineConfig }: { machineConfig: MachineConfig | null }) {
  const held = useHeldKeys();
  const keyboard = machineConfig?.keyboard;
  const described = useMemo(() => (keyboard ? describeKeyboard(keyboard) : null), [keyboard]);
  const name = machineConfig?.name ?? "";

  let map: React.ReactNode;
  let note: string;
  if (!machineConfig) {
    map = null;
    note = "No machine is loaded.";
  } else if (!described || described.type === "front-panel") {
    map = null;
    note = described ? `The ${name} is worked from its front panel's switches. It takes no typing.` : `The ${name} has no keyboard.`;
  } else if (described.type === "hex-keypad") {
    const heldDigits = new Set([...held.values()].map(keyToHex));
    const rows = KEYPADS[machineConfig.id]?.labels ?? PLAIN_PAD;
    map = (
      <div role="group" aria-label={`${name} keypad`} className="flex flex-col gap-1">
        {rows.map((row, r) => (
          <div key={r} className="flex gap-1">
            {row.map((label, c) => {
              const digit = label.length === 1 ? keyToHex(label) : null;
              return label === " " ? (
                <div key={c} className="h-8 w-14" />
              ) : (
                <div key={c} data-taken={digit !== null} data-held={digit !== null && heldDigits.has(digit)} className={`${CAP} h-8 w-14 text-[10px] ${capTone(digit !== null, digit !== null && heldDigits.has(digit))}`}>
                  {label}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
    note = "0 to 9 and A to F are typed from your keyboard. The dimmed keys are pressed on the keypad beside the display.";
  } else {
    map = (
      <div role="group" aria-label="Your keyboard" className="flex flex-col gap-1">
        {HOST_KEY_ROWS.map((row, r) => (
          <div key={r} className="flex gap-1 justify-center">
            {row.map((hostKey) => (
              <HostCap key={hostKey.code} hostKey={hostKey} takes={described.takes} held={held} />
            ))}
          </div>
        ))}
      </div>
    );
    note = `Bright keys are ones the ${name} takes; it has no key for the dimmed ones. A key lights while you hold it, unless you are typing in the editor. Keys reach the machine while it runs. A US keyboard is drawn.`;
  }

  return (
    <div className="h-full flex flex-col items-center justify-center bg-retro-navy/50 p-4 gap-3 overflow-auto">
      <div className="text-[10px] text-text-muted uppercase tracking-wider">Keyboard Map{name ? ` \u2014 ${name}` : ""}</div>
      {map}
      <div className="text-[10px] text-text-muted text-center max-w-md">{note}</div>
    </div>
  );
}
