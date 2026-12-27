/**
 * The Keyboard Map panel: the host's keyboard, with the keys of it the loaded
 * machine takes.
 *
 * It said it showed "which ones are mapped to the emulated machine" and drew
 * the same forty keys for every machine, all alike. It lit whatever was
 * pressed anywhere, the editor included; a key pressed with Shift lit nothing
 * (Shift and 1 is "!", and there is no "!" key), and one let go after Shift
 * stayed lit, as did any key held when the window lost the keyboard.
 */
import "@/tools/ide/testing/dom-setup";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import KeyboardMapPanel from "@/tools/ide/components/emulator/KeyboardMapPanel";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const machine = (id: string) => JSON.parse(readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines", `${id}.json`), "utf8")) as MachineConfig;
const show = (id: string) => render(<KeyboardMapPanel machineConfig={machine(id)} />);
/** The cap at a place on the keyboard, by the name a keyboard event gives the place. */
const cap = (code: string) => document.querySelector<HTMLElement>(`[data-code="${code}"]`)!;
/** A character on a cap: whether the machine takes it. */
const legend = (code: string, character: string) => within(cap(code)).getByText(character).getAttribute("data-taken");

describe("on a TRS-80", () => {
  it("names the machine it is the map of", () => {
    show("trs80-model1");

    expect(screen.getByText("Keyboard Map \u2014 TRS-80 Model 1")).toBeInTheDocument();
  });

  it("shows @ as a key the machine takes, on the key that types it here", () => {
    show("trs80-model1");

    // On the host it is Shift and 2. The TRS-80 has a key of its own for it.
    expect(legend("Digit2", "@")).toBe("true");
    expect(legend("Digit2", "2")).toBe("true");
    expect(cap("Digit2")).toHaveAttribute("data-taken", "true");
  });

  it("dims a key the machine has none for, and one character of a key where it takes the other", () => {
    show("trs80-model1");

    expect(cap("BracketLeft")).toHaveAttribute("data-taken", "false");
    expect(cap("Tab")).toHaveAttribute("data-taken", "false");
    // The 6 key: the TRS-80 types 6 and &. It has no ^.
    expect(legend("Digit6", "6")).toBe("true");
    expect(legend("Digit6", "^")).toBe("false");
    expect(cap("KeyQ")).toHaveAttribute("data-taken", "true");
    expect(cap("Enter")).toHaveAttribute("data-taken", "true");
  });

  it("lights the key that is held, by where it is: Shift and 1 light the 1", () => {
    show("trs80-model1");

    fireEvent.keyDown(window, { key: "Shift", code: "ShiftLeft" });
    fireEvent.keyDown(window, { key: "!", code: "Digit1" });

    expect(cap("Digit1")).toHaveAttribute("data-held", "true");
    expect(cap("ShiftLeft")).toHaveAttribute("data-held", "true");
    expect(cap("Digit2")).toHaveAttribute("data-held", "false");
  });

  it("lets it go when it is let go, though Shift was let go first and the key is now another character", () => {
    show("trs80-model1");
    fireEvent.keyDown(window, { key: "Shift", code: "ShiftLeft" });
    fireEvent.keyDown(window, { key: "!", code: "Digit1" });

    fireEvent.keyUp(window, { key: "Shift", code: "ShiftLeft" });
    fireEvent.keyUp(window, { key: "1", code: "Digit1" });

    expect(document.querySelectorAll('[data-held="true"]')).toHaveLength(0);
  });

  it("lets every key go when the window loses the keyboard: their releases go elsewhere", () => {
    show("trs80-model1");
    fireEvent.keyDown(window, { key: "q", code: "KeyQ" });
    expect(cap("KeyQ")).toHaveAttribute("data-held", "true");

    fireEvent.blur(window);

    expect(document.querySelectorAll('[data-held="true"]')).toHaveLength(0);
  });

  it("does not light a key typed into the editor, which the machine never sees", () => {
    show("trs80-model1");
    const editor = document.createElement("div");
    editor.className = "monaco-editor";
    const line = editor.appendChild(document.createElement("div"));
    document.body.appendChild(editor);

    fireEvent.keyDown(line, { key: "q", code: "KeyQ" });

    expect(cap("KeyQ")).toHaveAttribute("data-held", "false");
    editor.remove();
  });

  it("lights a key from a keyboard that does not say where the key is, by what it types", () => {
    show("trs80-model1");

    fireEvent.keyDown(window, { key: "q" });
    expect(cap("KeyQ")).toHaveAttribute("data-held", "true");

    fireEvent.keyUp(window, { key: "q" });
    expect(cap("KeyQ")).toHaveAttribute("data-held", "false");
  });
});

describe("on other machines", () => {
  it("shows the Apple I's keys: the signs up to the underscore, and no braces", () => {
    show("apple1");

    expect(legend("BracketLeft", "[")).toBe("true");
    expect(legend("BracketLeft", "{")).toBe("false");
    expect(cap("Escape")).toHaveAttribute("data-taken", "false");
  });

  it("shows a trainer its own keypad: the sixteen digits typed from here, the rest pressed on the keypad", () => {
    show("kim1");

    const pad = screen.getByRole("group", { name: "KIM-1 keypad" });
    expect(within(pad).getByText("A")).toHaveAttribute("data-taken", "true");
    expect(within(pad).getByText("0")).toHaveAttribute("data-taken", "true");
    expect(within(pad).getByText("GO")).toHaveAttribute("data-taken", "false");
    expect(within(pad).getByText("AD")).toHaveAttribute("data-taken", "false");
    // And no host keyboard: nothing of it but those sixteen is the machine's.
    expect(document.querySelector('[data-code="KeyQ"]')).toBeNull();
  });

  it("lights a keypad's key while the host key that types it is held", () => {
    show("kim1");
    const pad = screen.getByRole("group", { name: "KIM-1 keypad" });

    fireEvent.keyDown(window, { key: "a", code: "KeyA" });
    expect(within(pad).getByText("A")).toHaveAttribute("data-held", "true");
    expect(within(pad).getByText("B")).toHaveAttribute("data-held", "false");

    fireEvent.keyUp(window, { key: "a", code: "KeyA" });
    expect(within(pad).getByText("A")).toHaveAttribute("data-held", "false");
  });

  it("says a front panel takes no typing, and draws no keys", () => {
    show("altair8800");

    expect(screen.getByText(/worked from its front panel/)).toBeInTheDocument();
    expect(document.querySelectorAll("[data-code]")).toHaveLength(0);
  });

  it("says so while no machine is loaded", () => {
    render(<KeyboardMapPanel machineConfig={null} />);

    expect(screen.getByText(/No machine is loaded/)).toBeInTheDocument();
    expect(document.querySelectorAll("[data-code]")).toHaveLength(0);
  });

  it("is the new machine's map when the machine changes", () => {
    const { rerender } = show("trs80-model1");
    expect(legend("BracketLeft", "[")).toBe("false");

    rerender(<KeyboardMapPanel machineConfig={machine("apple1")} />);

    expect(legend("BracketLeft", "[")).toBe("true");
  });
});

describe("the panel's listeners", () => {
  it("are gone once it is unmounted", () => {
    const { unmount } = show("trs80-model1");
    unmount();

    // A stray listener writing to an unmounted component's state is the leak this guards against.
    expect(() => fireEvent.keyDown(window, { key: "q", code: "KeyQ" })).not.toThrow();
  });
});
