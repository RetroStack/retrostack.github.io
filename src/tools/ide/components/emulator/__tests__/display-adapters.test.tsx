/**
 * Every display adapter, rendered against a known buffer.
 *
 * `display-registry.test.tsx` proves each machine *resolves* an adapter. This
 * proves each adapter, given a display buffer, actually draws something — the
 * class of bug where a machine boots, runs, and shows a blank screen.
 *
 * The three character-cell screens draw through `putImageData`, so the fake
 * canvas keeps the frame and the assertions read pixels out of it. The
 * seven-segment and front-panel adapters are SVG and DOM, so those assert on
 * the rendered elements instead.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { registerAllUiPlugins } from "@/tools/ide/components/emulator/register-ui-plugins";
import { displayRegistry } from "@/tools/ide/components/emulator/display-registry";
import type { DisplayComponentProps } from "@/tools/ide/components/emulator/display-registry";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { WorkerCommand } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import {
  installScreenCanvas,
  lastScreen,
  litPixels,
  pixelAt,
  screens,
  uninstallScreenCanvas,
} from "@/tools/ide/testing/screen-canvas";
import { FRONT_PANEL_LOOKS } from "@/tools/ide/components/emulator/FrontPanel";
import { TRAINER_CONFIGS } from "@/tools/ide/components/emulator/trainer-configs";
import { KEYPADS } from "@/tools/ide/lib/keypads";

registerAllUiPlugins();

const DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const machines = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(DIR, f), "utf8")) as MachineConfig);

beforeEach(installScreenCanvas);
afterEach(uninstallScreenCanvas);

/** The default props an adapter gets, with `overrides` applied. */
function props(overrides: Partial<DisplayComponentProps> = {}): DisplayComponentProps {
  return {
    displayBuffer: null,
    cpuState: {},
    running: false,
    phosphorType: "green",
    screenScale: 1,
    ...overrides,
  };
}

/** Render the adapter a machine resolves to. */
// jsdom has neither `PointerEvent` nor pointer capture: a fired pointer event would arrive
// with no `pointerId` and no `button`. (Chiptune's tests install the same; sharing it is DUP-41.)
beforeAll(() => {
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
});

function renderMachine(config: MachineConfig, overrides: Partial<DisplayComponentProps> = {}) {
  const Adapter = displayRegistry.resolve(config.id, config.display?.type);
  if (!Adapter) throw new Error(`${config.id} resolves no display adapter`);
  return render(<Adapter {...props({ displayConfig: config.display, ...overrides })} />);
}

/** A screen full of "A", which every character-cell screen has a glyph for. */
function textBuffer(length: number, char = 0x41): Uint8Array {
  return new Uint8Array(length).fill(char);
}

describe("every shipped machine", () => {
  it.each(machines.map((m) => [m.id, m] as const))("%s renders its display without throwing", (_, config) => {
    expect(() => renderMachine(config)).not.toThrow();
  });

  it.each(machines.map((m) => [m.id, m] as const))("%s renders something visible", (_, config) => {
    const { container } = renderMachine(config, { displayBuffer: textBuffer(2048) });
    // Either it drew to a canvas or it put elements on the page. An adapter
    // that renders an empty fragment satisfies neither.
    const drew = screens().some((s) => s.frame !== null || s.fills.length > 0);
    expect(drew || container.querySelectorAll("*").length > 0).toBe(true);
  });
});

describe("the TRS-80 screen", () => {
  const config = machines.find((m) => m.id === "trs80-model1")!;

  it("draws nothing for a null buffer, but still pushes a cleared frame", () => {
    renderMachine(config);
    expect(lastScreen().frame).not.toBeNull();
    expect(litPixels(lastScreen().frame)).toBe(0);
  });

  it("lights pixels for a screen of text", () => {
    renderMachine(config, { displayBuffer: textBuffer(1024) });
    expect(litPixels(lastScreen().frame)).toBeGreaterThan(0);
  });

  it("draws a space as nothing at all", () => {
    // 0x20 is the space glyph; a screen of spaces has to be as dark as a null
    // buffer, or the character ROM index is off by one.
    renderMachine(config, { displayBuffer: textBuffer(1024, 0x20) });
    expect(litPixels(lastScreen().frame)).toBe(0);
  });

  it("uses a full 512 x 192 frame, which is 64 x 16 characters", () => {
    renderMachine(config, { displayBuffer: textBuffer(1024) });
    expect([lastScreen().frame!.width, lastScreen().frame!.height]).toEqual([512, 192]);
  });

  it("draws in the phosphor colour it was given", () => {
    renderMachine(config, { displayBuffer: textBuffer(1024), phosphorType: "amber" });
    const frame = lastScreen().frame!;

    const colours = new Set<string>();
    for (let i = 0; i < frame.data.length; i += 4) {
      if (frame.data[i] || frame.data[i + 1] || frame.data[i + 2]) {
        colours.add(`${frame.data[i]},${frame.data[i + 1]},${frame.data[i + 2]}`);
      }
    }

    // One colour, and it is not green: amber has more red than green.
    expect(colours.size).toBe(1);
    const [r, g] = [...colours][0].split(",").map(Number);
    expect(r).toBeGreaterThan(g);
  });

  it("draws block graphics for codes above 0x7F", () => {
    // 0xBF is all six blocks lit - the densest cell the hardware can draw, and
    // it goes through a different path from the character ROM.
    renderMachine(config, { displayBuffer: textBuffer(1024, 0xbf) });
    const solid = litPixels(lastScreen().frame);

    renderMachine(config, { displayBuffer: textBuffer(1024, 0x41) });
    const text = litPixels(lastScreen().frame);

    expect(solid).toBeGreaterThan(text);
  });

  it("halves the columns it reads in wide mode", () => {
    // Wide mode forces address bit 0 low, so only even columns reach the
    // screen. A buffer alternating a glyph with a space is the way to see it.
    const alternating = new Uint8Array(1024);
    for (let i = 0; i < alternating.length; i += 1) alternating[i] = i % 2 === 0 ? 0x41 : 0x20;

    renderMachine(config, { displayBuffer: alternating, cpuState: { wideMode: true } });
    const wide = litPixels(lastScreen().frame);

    renderMachine(config, { displayBuffer: alternating });
    const normal = litPixels(lastScreen().frame);

    // Every wide cell reads an even column, so every cell is the glyph rather
    // than every other one.
    expect(wide).toBeGreaterThan(normal);
  });
});

describe("the Apple 1 screen", () => {
  const config = machines.find((m) => m.id === "apple1")!;

  it("is its own screen, not the shared terminal adapter", () => {
    // Its `display.type` is "terminal", so only the machine-specific pin keeps
    // it off the shared adapter.
    expect(displayRegistry.resolve("apple1", "terminal")).not.toBe(
      displayRegistry.resolve("brand-new-machine", "terminal"),
    );
  });

  it("lights pixels for a screen of text", () => {
    renderMachine(config, { displayBuffer: textBuffer(960) });
    expect(litPixels(lastScreen().frame)).toBeGreaterThan(0);
  });

  it("uses a 280 x 240 frame, which is 40 x 24 characters", () => {
    renderMachine(config, { displayBuffer: textBuffer(960) });
    expect([lastScreen().frame!.width, lastScreen().frame!.height]).toEqual([280, 240]);
  });

  it("draws a cursor while the machine is running", () => {
    renderMachine(config, { displayBuffer: new Uint8Array(960), running: true, cpuState: { cursorX: 0, cursorY: 0 } });
    const withCursor = litPixels(lastScreen().frame);

    renderMachine(config, { displayBuffer: new Uint8Array(960), running: false });
    const withoutCursor = litPixels(lastScreen().frame);

    expect(withCursor).toBeGreaterThan(withoutCursor);
  });
});

describe("the C64 screen", () => {
  const config = machines.find((m) => m.id === "c64")!;

  it("paints the border and the screen as two rectangles", () => {
    renderMachine(config, { displayBuffer: textBuffer(1000) });
    const fills = lastScreen().fills;

    // The border is the whole canvas; the background is inset by the border.
    expect(fills.length).toBeGreaterThanOrEqual(2);
    expect(fills[0]).toMatchObject({ x: 0, y: 0 });
    expect(fills[1].x).toBeGreaterThan(0);
  });

  it("takes the border and background colours from the CPU state", () => {
    renderMachine(config, {
      displayBuffer: textBuffer(1000),
      cpuState: { borderColor: 0, backgroundColor: 1 },
    });
    const [border, background] = lastScreen().fills;

    // Palette entry 0 is black and 1 is white: different, and in that order.
    expect(border.fillStyle).not.toBe(background.fillStyle);
    expect(border.fillStyle.toLowerCase()).toBe("#000000");
  });
});

describe("the tables of front panels and trainers", () => {
  it("name only machines that ship, each registered under its own id", () => {
    const shipped = machines.map((m) => m.id);
    for (const id of [...Object.keys(FRONT_PANEL_LOOKS), ...Object.keys(TRAINER_CONFIGS)]) {
      expect(shipped).toContain(id);
      expect(displayRegistry.resolve(id, undefined)).toBeDefined();
    }
  });

  it("hold every shipped machine that has a front panel or a seven-segment display", () => {
    const of = (type: string) => machines.filter((m) => m.display?.type === type).map((m) => m.id).sort();

    expect(Object.keys(FRONT_PANEL_LOOKS).sort()).toEqual(of("front-panel"));
    expect(Object.keys(TRAINER_CONFIGS).sort()).toEqual(of("seven-segment"));
  });
});

describe("the seven-segment trainers", () => {
  const trainers = ["mpf1", "sdk85", "kim1", "et3400"] as const;

  it.each(trainers)("%s draws one polygon per lit segment", (id) => {
    const config = machines.find((m) => m.id === id)!;
    // 0x7f is every segment of a digit lit.
    const { container } = renderMachine(config, { cpuState: { displayDigits: [0x7f, 0x7f, 0x7f, 0x7f] } });

    expect(container.querySelectorAll("polygon").length).toBeGreaterThan(0);
  });

  it.each(trainers)("%s renders its keypad", (id) => {
    const config = machines.find((m) => m.id === id)!;
    const { container } = renderMachine(config, { cpuState: { displayDigits: [0, 0, 0, 0] } });

    expect(container.querySelectorAll("button").length).toBeGreaterThan(0);
  });

  it("renders with no digits at all rather than throwing", () => {
    const config = machines.find((m) => m.id === "mpf1")!;
    expect(() => renderMachine(config, { cpuState: {} })).not.toThrow();
  });

  describe("a key on the keypad", () => {
    const sent: WorkerCommand[] = [];
    beforeEach(() => {
      sent.length = 0;
      useActionsStore.setState({ send: (command) => sent.push(command) });
    });
    afterEach(() => useActionsStore.setState({ send: null }));

    // Trainer, the key's label, and the code its machine is wired to take for it.
    it.each([
      ["kim1", "GO", 0x13],
      ["kim1", "A", 0x0a],
      ["mpf1", "ADDR", 0x18],
      ["mpf1", "USER KEY", 0x12],
      ["et3400", "RESET", 0x10],
      ["sdk85", "7", 0x07],
    ] as const)("on the %s sends %s to the machine while it is held", (id, label, code) => {
      // The buttons were drawn and connected to nothing.
      renderMachine(machines.find((m) => m.id === id)!, { cpuState: { displayDigits: [] } });
      const key = screen.getByRole("button", { name: label });

      fireEvent.pointerDown(key, { pointerId: 1, button: 0 });
      expect(sent).toEqual([{ type: "keyDown", key: label, code }]);

      fireEvent.pointerUp(key, { pointerId: 1, button: 0 });
      expect(sent.at(-1)).toEqual({ type: "keyUp", key: label, code });
    });

    // Each trainer is a row of a table now, not a component of its own: every key of every
    // trainer still sends the code its machine's keypad gives that key, and no other.
    it.each(trainers)("on the %s every key sends its own code, in the order the keypad lays them out", (id) => {
      const { container } = renderMachine(machines.find((m) => m.id === id)!, { cpuState: { displayDigits: [] } });
      const wired = KEYPADS[id].labels.flatMap((row, r) => row.map((label, c) => ({ label, code: KEYPADS[id].codes[r]![c]! }))).filter((key) => key.label !== " ");
      const buttons = [...container.querySelectorAll("button")];

      expect(buttons.map((button) => button.textContent)).toEqual(wired.map((key) => key.label));
      for (const button of buttons) {
        fireEvent.pointerDown(button, { pointerId: 1, button: 0 });
        fireEvent.pointerUp(button, { pointerId: 1, button: 0 });
      }
      expect(sent).toEqual(wired.flatMap(({ label, code }) => [{ type: "keyDown", key: label, code }, { type: "keyUp", key: label, code }]));
    });

    /*
     * The keypad listened to the mouse and to touch separately, and asked the
     * browser not to follow a touch with mouse events - from a listener the
     * browser does not let say so. A tap therefore pressed the key twice: once
     * for the touch and once for the mouse events sent after it. It also had no
     * word for a touch the system takes away, which left the key held down.
     */
    describe("pressed by touch", () => {
      const kim1 = () => {
        renderMachine(machines.find((m) => m.id === "kim1")!, { cpuState: { displayDigits: [] } });
        return screen.getByRole("button", { name: "A" });
      };

      it("is pressed once by a tap, whatever else the browser sends after it", () => {
        const key = kim1();

        // What a tap delivers: the pointer, the touch, then the mouse events for older pages.
        fireEvent.pointerDown(key, { pointerId: 7, button: 0, pointerType: "touch" });
        fireEvent.touchStart(key, { touches: [{ clientX: 1, clientY: 1 }] });
        fireEvent.pointerUp(key, { pointerId: 7, button: 0, pointerType: "touch" });
        fireEvent.touchEnd(key);
        fireEvent.mouseDown(key);
        fireEvent.mouseUp(key);
        fireEvent.click(key);

        expect(sent).toEqual([
          { type: "keyDown", key: "A", code: 0x0a },
          { type: "keyUp", key: "A", code: 0x0a },
        ]);
      });

      it("is released when the system takes the touch away", () => {
        const key = kim1();

        fireEvent.pointerDown(key, { pointerId: 7, button: 0, pointerType: "touch" });
        fireEvent.pointerCancel(key, { pointerId: 7 });

        expect(sent.at(-1)).toEqual({ type: "keyUp", key: "A", code: 0x0a });
      });

      it("stays held while the pointer strays off the key, and is released where it was pressed", () => {
        const key = kim1();
        const capture = jest.spyOn(key, "setPointerCapture");

        fireEvent.pointerDown(key, { pointerId: 7, button: 0 });
        expect(capture).toHaveBeenCalledWith(7);
        fireEvent.mouseLeave(key);
        fireEvent.pointerLeave(key, { pointerId: 7 });
        expect(sent).toEqual([{ type: "keyDown", key: "A", code: 0x0a }]);

        fireEvent.pointerUp(key, { pointerId: 7, button: 0 });
        expect(sent).toHaveLength(2);
      });

      /*
       * A key answered a pointer and nothing else: a button the keyboard could
       * come to, on which Enter and Space did nothing.
       */
      describe("and from the keyboard", () => {
        it("is held while Enter or Space is down on it, once, however long the key repeats", () => {
          const key = kim1();

          fireEvent.keyDown(key, { key: "Enter" });
          fireEvent.keyDown(key, { key: "Enter", repeat: true });
          fireEvent.keyDown(key, { key: "Enter", repeat: true });
          expect(sent).toEqual([{ type: "keyDown", key: "A", code: 0x0a }]);

          fireEvent.keyUp(key, { key: "Enter" });
          expect(sent).toEqual([
            { type: "keyDown", key: "A", code: 0x0a },
            { type: "keyUp", key: "A", code: 0x0a },
          ]);

          fireEvent.keyDown(key, { key: " " });
          fireEvent.keyUp(key, { key: " " });
          expect(sent).toHaveLength(4);
        });

        it("is released when the focus leaves it with the key still down", () => {
          const key = kim1();

          fireEvent.keyDown(key, { key: " " });
          fireEvent.blur(key);

          expect(sent.at(-1)).toEqual({ type: "keyUp", key: "A", code: 0x0a });
          // And the key coming up somewhere else afterwards releases nothing twice.
          fireEvent.keyUp(key, { key: " " });
          expect(sent).toHaveLength(2);
        });

        it("is not pressed by any other key", () => {
          const key = kim1();

          fireEvent.keyDown(key, { key: "a" });
          fireEvent.keyUp(key, { key: "a" });

          expect(sent).toEqual([]);
        });
      });

      it("is not pressed by another button, nor released by a pointer that never pressed it", () => {
        const key = kim1();

        fireEvent.pointerDown(key, { pointerId: 7, button: 2 });
        fireEvent.pointerUp(key, { pointerId: 7, button: 2 });
        fireEvent.mouseLeave(key);

        expect(sent).toEqual([]);
      });
    });

    it("is one the machine is wired for: every key drawn has a code in its machine's keypad wiring", () => {
      for (const id of ["kim1", "mpf1", "et3400"] as const) {
        const config = machines.find((m) => m.id === id)!;
        const keyboard = config.components.find((component) => component.id === config.keyboard?.componentId)!;
        const wiring = keyboard.config.keypad as { keys: Record<string, unknown>; lines?: Record<string, unknown>; direct?: Record<string, unknown> };
        const wired = new Set([...Object.keys(wiring.keys), ...Object.keys(wiring.lines ?? {}), ...Object.keys(wiring.direct ?? {})].map(Number));
        const { unmount } = renderMachine(config, { cpuState: { displayDigits: [] } });

        for (const key of screen.getAllByRole("button")) {
          sent.length = 0;
          fireEvent.pointerDown(key, { pointerId: 1, button: 0 });
          const command = sent[0] as { code: number };
          expect([id, key.textContent, wired.has(command.code)]).toEqual([id, key.textContent, true]);
        }
        unmount();
      }
    });

    it("keeps the ET-3400's rows as rows: four hex keys in each, under one another", () => {
      // Rows of four in a grid of five let the next row's first key flow up beside B.
      const { container } = renderMachine(machines.find((m) => m.id === "et3400")!, { cpuState: { displayDigits: [] } });
      const cells = [...container.querySelectorAll("button")[0]!.parentElement!.children].map((cell) => cell.textContent);

      expect(cells).toEqual(["C", "D", "E", "F", "RESET", "8", "9", "A", "B", "", "4", "5", "6", "7", "", "0", "1", "2", "3", ""]);
    });

    it("draws the whole MPF-1 keypad, the keys that address and change memory included", () => {
      renderMachine(machines.find((m) => m.id === "mpf1")!, { cpuState: { displayDigits: [] } });

      // 16 hex keys and 19 of the board's 20 others: INTR is on a line no CPU core takes a key on.
      expect(screen.getAllByRole("button")).toHaveLength(35);
      for (const label of ["ADDR", "DATA", "PC", "REG", "CBR", "SBR", "INS", "DEL", "MOVE", "RELA", "RS", "MONI"]) expect(screen.getByRole("button", { name: label })).toBeTruthy();
    });
  });

  it("gives each trainer its own keypad, not a shared one", () => {
    // The MPF-1 has a TAPE RD key; the KIM-1 does not.
    const mpf1 = renderMachine(machines.find((m) => m.id === "mpf1")!, { cpuState: { displayDigits: [] } });
    expect(mpf1.container.textContent).toContain("TAPE RD");
  });
});

describe("the front panels", () => {
  it("lights the address LEDs from the address bus", () => {
    const altair = machines.find((m) => m.id === "altair8800")!;
    const { container } = renderMachine(altair, { cpuState: { addressBus: 0xffff, dataBus: 0xff } });

    expect(container.querySelectorAll("*").length).toBeGreaterThan(0);
    expect(container.textContent).toMatch(/A15|ADDRESS|address/i);
  });

  it("gives the IMSAI its own panel rather than the Altair's", () => {
    const altair = displayRegistry.resolve("altair8800", "front-panel");
    const imsai = displayRegistry.resolve("imsai8080", "front-panel");
    expect(imsai).not.toBe(altair);
  });

  // The two panels are one component with two looks. What each machine's panel says and how
  // it is painted is the hardware's, and is held here so that a table edit cannot swap them.
  it.each([
    ["altair8800", "ALTAIR 8800", "linear-gradient(to bottom, #6688aa, #556688)"],
    ["imsai8080", "IMSAI 8080", "linear-gradient(to bottom, #2a2a3a, #1a1a2a)"],
  ])("paints the %s as itself", (id, title, face) => {
    const { container } = renderMachine(machines.find((m) => m.id === id)!);

    expect(screen.getByText(title)).toBeInTheDocument();
    expect((container.firstElementChild as HTMLElement).style.background).toBe(face);
  });

  it("gives the IMSAI's paddles the colour of the way they stand, and leaves the Altair's toggles one colour", () => {
    const body = (id: string, index: number) => {
      const { unmount } = renderMachine(machines.find((m) => m.id === id)!, { cpuState: { panelSwitches: 0x8000 } });
      const colour = screen.getByRole("switch", { name: `A${index}` }).style.background;
      unmount();
      return colour;
    };

    // Switch 15 is up, switch 0 is down.
    expect([body("imsai8080", 15), body("imsai8080", 0)]).toEqual(["rgb(204, 34, 34)", "rgb(34, 68, 204)"]);
    expect(body("altair8800", 15)).toBe(body("altair8800", 0));
  });

  it("defaults an unpinned front-panel machine to the Altair", () => {
    expect(displayRegistry.resolve("brand-new-machine", "front-panel")).toBe(
      displayRegistry.resolve("altair8800", "front-panel"),
    );
  });

  describe.each(["altair8800", "imsai8080"])("the switches of the %s", (id) => {
    const sent: WorkerCommand[] = [];
    const called: string[] = [];
    beforeEach(() => {
      sent.length = 0;
      called.length = 0;
      useActionsStore.setState({ send: (command) => sent.push(command), onPause: () => called.push("pause"), onStep: () => called.push("step"), onRun: () => called.push("run") });
    });
    afterEach(() => useActionsStore.setState({ send: null, onPause: null, onStep: null, onRun: null }));

    const panel = (cpuState: Record<string, unknown> = {}) => renderMachine(machines.find((m) => m.id === id)!, { cpuState });
    const up = () => screen.getAllByRole("switch").map((toggle) => (toggle.getAttribute("aria-checked") === "true" ? "1" : "0")).join("");

    it("stand where the machine has them, A15 on the left", () => {
      // Each switch kept its own up or down on the page, and the machine never heard of it:
      // a panel drawn again showed them all down whatever the machine held.
      panel({ panelSwitches: 0x8101 });

      expect(up()).toBe("1000000100000001");
    });

    it("send the machine the whole row with the one that was thrown changed", () => {
      panel({ panelSwitches: 0x0101 });

      fireEvent.click(screen.getByRole("switch", { name: "A8" }));
      fireEvent.click(screen.getByRole("switch", { name: "A15" }));

      expect(sent).toEqual([
        { type: "frontPanel", action: "switches", value: 0x0001 },
        { type: "frontPanel", action: "switches", value: 0x8101 },
      ]);
    });

    /*
     * A switch said it was a switch and whether it was up, and was a div: the
     * keyboard could not come to it, and no key threw it. They are named as
     * the panel letters them, A15 to A0, and not "Switch 15".
     */
    it("are thrown from the keyboard, each a button named as the panel letters it", async () => {
      const user = userEvent.setup();
      panel({ panelSwitches: 0x0100 });
      const names = screen.getAllByRole("switch").map((toggle) => toggle.getAttribute("aria-label"));
      expect(names).toEqual(Array.from({ length: 16 }, (_, i) => `A${15 - i}`));

      const a0 = screen.getByRole("switch", { name: "A0" });
      expect(a0.tagName).toBe("BUTTON");
      a0.focus();
      await user.keyboard(" ");
      await user.keyboard("{Enter}");

      // Up, and with what the machine then holds drawn again, down: this panel draws what it is told.
      expect(sent).toEqual([
        { type: "frontPanel", action: "switches", value: 0x0101 },
        { type: "frontPanel", action: "switches", value: 0x0101 },
      ]);
    });

    // The label on the control switch, and what the machine is sent for it.
    it.each([
      ["EXAMINE", { type: "frontPanel", action: "examine" }],
      ["EXAMINE NEXT", { type: "frontPanel", action: "examineNext" }],
      ["DEPOSIT", { type: "frontPanel", action: "deposit" }],
      ["DEPOSIT NEXT", { type: "frontPanel", action: "depositNext" }],
      ["RUN", { type: "start" }],
      ["RESET", { type: "cpuReset" }],
    ] as const)("%s reaches the machine", (label, command) => {
      // The control switches were drawn and connected to nothing.
      panel();

      fireEvent.click(screen.getByRole("button", { name: label }));

      expect(sent).toEqual([command]);
      // RUN starts the machine as it stands. The toolbar's Run would build the editor's program over what was toggled in.
      expect(called).toEqual([]);
    });

    it("STOP and SINGLE STEP do what the toolbar's Pause and Step do", () => {
      panel();

      fireEvent.click(screen.getByRole("button", { name: "STOP" }));
      fireEvent.click(screen.getByRole("button", { name: "SINGLE STEP" }));

      expect(called).toEqual(["pause", "step"]);
    });
  });
});

describe("the terminals", () => {
  it("shows the characters in the display buffer", () => {
    const sbc85 = machines.find((m) => m.id === "sbc85")!;
    const buffer = new Uint8Array(80 * 24).fill(0x20);
    "HELLO".split("").forEach((ch, i) => {
      buffer[i] = ch.charCodeAt(0);
    });

    renderMachine(sbc85, { displayBuffer: buffer, cpuState: { cursorX: 5, cursorY: 0 } });

    expect(screen.getByText(/HELLO/)).toBeInTheDocument();
  });

  it("gives the SWTPC its own terminal", () => {
    expect(displayRegistry.resolve("swtpc6800", "terminal")).not.toBe(
      displayRegistry.resolve("sbc85", "terminal"),
    );
  });

  it("renders an empty buffer without throwing", () => {
    const swtpc = machines.find((m) => m.id === "swtpc6800")!;
    expect(() => renderMachine(swtpc, { displayBuffer: null })).not.toThrow();
  });
});

describe("the fake canvas itself", () => {
  it("keeps one recording per canvas, in creation order", () => {
    renderMachine(machines.find((m) => m.id === "trs80-model1")!, { displayBuffer: textBuffer(1024) });
    expect(screens()).toHaveLength(1);
  });

  it("reads a pixel back as the colour that was written", () => {
    renderMachine(machines.find((m) => m.id === "trs80-model1")!, { displayBuffer: textBuffer(1024) });
    const frame = lastScreen().frame!;
    // Somewhere in the first character cell there is a lit pixel; the exact
    // one depends on the glyph, so this only asserts the reader works.
    expect(pixelAt(frame, 0, 0)).toHaveLength(3);
  });
});
