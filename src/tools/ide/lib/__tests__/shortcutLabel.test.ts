/*
 * The IDE's shortcut hints, read from the table the shortcuts sheet lists.
 * Six components typed "Ctrl+B" out by hand, so a Mac was told of a key the
 * page binds to Command there.
 */
import { IDE_SHORTCUTS, shortcutLabel } from "../shortcuts";

describe("shortcutLabel", () => {
  it("is the table's keys off a Mac", () => {
    expect(shortcutLabel("assemble", false)).toBe("Ctrl+B");
    expect(shortcutLabel("buildAndRun", false)).toBe("Ctrl+Shift+B");
    expect(shortcutLabel("runPause", false)).toBe("F5");
  });

  it("names Command on a Mac, as the page's key handler accepts it there", () => {
    expect(shortcutLabel("assemble", true)).toBe("Cmd+B");
    expect(shortcutLabel("buildAndRun", true)).toBe("Cmd+Shift+B");
    expect(shortcutLabel("saveSource", true)).toBe("Cmd+S");
    expect(shortcutLabel("downloadBinary", true)).toBe("Cmd+Shift+E");
  });

  it("leaves the function keys alone", () => {
    expect(shortcutLabel("stepOut", true)).toBe("Shift+F11");
    expect(shortcutLabel("stepInto", true)).toBe("F11");
  });

  // The terminal sends Ctrl+letter to the machine as a control code: Command does not.
  it("keeps the terminal's tab as Ctrl on a Mac, where it is the Control key that sends it", () => {
    expect(shortcutLabel("terminalTab", true)).toBe("Ctrl+I");
  });

  it("has a label for every shortcut on the sheet", () => {
    for (const group of IDE_SHORTCUTS) {
      for (const item of group.items) expect(shortcutLabel(item.id, false)).toBe(item.keys);
    }
  });
});
