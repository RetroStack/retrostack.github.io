/**
 * What a machine's keyboard takes of the host's keys, as the Keyboard Map
 * panel draws it: asked of the handler the keys go through, so the map cannot
 * say other than the handler does.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createKeyboardHandler, describeKeyboard } from "@/tools/ide/lib/keyboard-handler";
import type { KeyboardConfig, MachineConfig } from "@/tools/ide/lib/types/machine-config";

const DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const machines = readdirSync(DIR)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(readFileSync(path.join(DIR, file), "utf8")) as MachineConfig);
const keyboardOf = (id: string) => machines.find((machine) => machine.id === id)!.keyboard!;
const taken = (config: KeyboardConfig, keys: string[]) => keys.filter((key) => describeKeyboard(config).takes(key));

describe("describeKeyboard", () => {
  it("has the TRS-80 take its own keys, @ among them, and the characters it types with Shift", () => {
    const keys = ["@", "a", "A", "1", "!", '"', ":", "*", "=", "Enter", " ", "Backspace", "Escape", "ArrowLeft", "Shift"];

    expect(taken(keyboardOf("trs80-model1"), keys)).toEqual(keys);
  });

  it("has it take nothing its keyboard has no key for", () => {
    expect(taken(keyboardOf("trs80-model1"), ["[", "]", "\\", "^", "_", "`", "~", "{", "Tab", "F1", "Control"])).toEqual([]);
  });

  it("has the Commodore 64 take its matrix's keys, and no character made with Shift: it has no map of them", () => {
    expect(taken(keyboardOf("c64"), ["a", "Z", "5", "+", "=", ":", "Enter", "ArrowRight", "ArrowDown", "Shift"])).toHaveLength(10);
    expect(taken(keyboardOf("c64"), ["!", '"', "@", "ArrowLeft", "ArrowUp", "Escape"])).toEqual([]);
  });

  it("has the Apple I take the characters its keyboard sends: capitals, and the signs up to the underscore", () => {
    expect(taken(keyboardOf("apple1"), ["a", "A", "0", "@", "[", "\\", "]", "^", "_", " ", "Enter", "Backspace"])).toHaveLength(12);
    expect(taken(keyboardOf("apple1"), ["`", "{", "|", "}", "~", "Escape", "Tab", "ArrowUp"])).toEqual([]);
  });

  it("has a terminal take any character, and the keys that are characters to it", () => {
    expect(taken(keyboardOf("sbc85"), ["a", "~", "{", " ", "Enter", "Backspace", "Escape", "Tab"])).toHaveLength(8);
    expect(taken(keyboardOf("sbc85"), ["ArrowUp", "Shift", "F1", "Control"])).toEqual([]);
  });

  it("has a trainer's keypad take the sixteen digits and nothing else", () => {
    expect(taken(keyboardOf("kim1"), ["0", "9", "a", "F", "g", "G", "Enter", " "])).toEqual(["0", "9", "a", "F"]);
  });

  it("has a front panel take nothing: it is worked by its switches", () => {
    expect(taken(keyboardOf("altair8800"), ["a", "1", "Enter", " "])).toEqual([]);
    expect(describeKeyboard(keyboardOf("altair8800")).type).toBe("front-panel");
  });

  it("goes by a map the machine's file gives, where it gives one", () => {
    const own: KeyboardConfig = { type: "keyboard-matrix", componentId: "keys", keyMap: { x: { row: 0, bit: 0 } } };

    expect(taken(own, ["x", "X", "y", "Enter"])).toEqual(["x", "X"]);
  });

  it("says of every machine's every key what the handler that takes the keys does", () => {
    const keys = [..."abcxyzABC0123456789 !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~", "Enter", "Backspace", "Escape", "Tab", "Shift", "Control", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "F1"];
    for (const machine of machines) {
      if (!machine.keyboard) continue;
      const described = describeKeyboard(machine.keyboard);
      for (const key of keys) {
        // A handler of its own for each press: one keeps no key held between them.
        const pressed = createKeyboardHandler(machine.keyboard).handleKeyDown({ key, preventDefault() {} } as KeyboardEvent, { send() {} });
        expect([machine.id, key, described.takes(key)]).toEqual([machine.id, key, pressed]);
      }
    }
  });

  it("presses nothing on any machine by asking", () => {
    // What it asks goes to a handler of its own and a worker that is nobody: there is nothing to observe but that it answers twice alike.
    const described = describeKeyboard(keyboardOf("trs80-model1"));

    expect([described.takes("!"), described.takes("!"), described.takes("a"), described.takes("[")]).toEqual([true, true, true, false]);
  });
});
