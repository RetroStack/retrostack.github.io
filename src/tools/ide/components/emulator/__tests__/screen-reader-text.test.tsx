/**
 * An emulated screen, for someone who cannot see it.
 *
 * The TRS-80, Apple I and C64 screens are canvases: pixels, with nothing to
 * say what they are or what is on them. An agent could already ask for a
 * screen's text; a screen reader was given a nameless picture.
 */
import "@/tools/ide/testing/dom-setup";
import { act, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import EmulatorDisplay from "@/tools/ide/components/emulator/EmulatorDisplay";
import { screenReaderText, screenText } from "@/tools/ide/lib/screen-text";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

const machine = (id: string) => JSON.parse(readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines", `${id}.json`), "utf8")) as MachineConfig;

/** A TRS-80 frame with `text` at the top left. */
const frame = (text: string) => {
  const buffer = new Uint8Array(1024).fill(0x20);
  buffer.set(Array.from(text, (char) => char.charCodeAt(0)));
  return buffer;
};

const show = (id: string) => {
  const config = machine(id);
  return render(<EmulatorDisplay machineId={config.id} displayConfig={config.display} crtEffects={false} />);
};
const live = () => document.querySelector('[aria-live="polite"]');

beforeEach(() => {
  jest.useFakeTimers();
  useDisplayStore.setState({ screenReaderText: false });
  useEmulatorStore.setState({ displayBuffer: frame("READY"), cpuState: {}, runState: "paused" });
});
afterEach(() => jest.useRealTimers());

describe("an emulated screen", () => {
  it.each([
    ["trs80-model1", "TRS-80 screen"],
    ["apple1", "Apple I screen"],
    ["c64", "Commodore 64 screen"],
  ])("of the %s is a picture with a name: %s", (id, name) => {
    show(id);

    expect(screen.getByRole("img", { name }).tagName).toBe("CANVAS");
  });

  it("is not read out unless that is asked for: a whole screen, said again whenever it changes, is a lot", () => {
    show("trs80-model1");

    expect(live()).toBeNull();
  });
});

describe("an emulated screen, read to a screen reader", () => {
  beforeEach(() => useDisplayStore.setState({ screenReaderText: true }));

  it("is a region that is read politely and not seen, holding what the screen shows", () => {
    const config = machine("trs80-model1");
    show("trs80-model1");

    expect(live()).toHaveClass("sr-only");
    expect(live()).toHaveTextContent("READY");
    expect(live()!.textContent).toBe(screenReaderText(screenText({ display: config.display, buffer: frame("READY"), cpuState: {} })));
  });

  it("follows the screen about once a second, not on every frame the machine draws", () => {
    show("trs80-model1");

    act(() => useEmulatorStore.setState({ displayBuffer: frame("READY >") }));
    act(() => useEmulatorStore.setState({ displayBuffer: frame("HELLO") }));
    // Two frames on, and it still says what it said.
    expect(live()!.textContent).toBe("READY");

    act(() => jest.advanceTimersByTime(1000));
    expect(live()!.textContent).toBe("HELLO");
  });

  it("stops when it is switched off", () => {
    show("trs80-model1");

    act(() => useDisplayStore.setState({ screenReaderText: false }));

    expect(live()).toBeNull();
  });

  it("is not drawn for a display that is on the page as it is: a trainer's digits", () => {
    useEmulatorStore.setState({ displayBuffer: null, cpuState: { displayDigits: [0x3f, 0x06] } });
    show("kim1");

    expect(live()).toBeNull();
  });
});
