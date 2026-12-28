/**
 * The ROM dialog had no way out.
 *
 * Seven of the fifteen shipped machines declare a ROM that is in no repository,
 * so switching to one of them raised a `position:fixed; inset:0; z-index:1000`
 * overlay whose only Close button was rendered inside `{!hasMissing && …}` — that
 * is, it existed only when nothing was missing. There was no Escape handler and
 * no backdrop dismiss either, so the mouse could not leave the dialog at all, and
 * because `machineId` is persisted a reload brought it straight back.
 *
 * It was never a hard trap: with no focus trap, Tab reached the toolbar behind
 * it and the machine selector was still keyboard-operable. That is its own bug —
 * a modal leaking focus to the whole page — so the fix adds the trap as well, and
 * these tests pin both halves.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useToastStore } from "@/tools/ide/store/toast-store";
import userEvent from "@testing-library/user-event";
import RomUploadDialog from "@/tools/ide/components/ui/RomUploadDialog";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const config = {
  id: "kim1",
  name: "KIM-1",
  cpu: "6502",
  cpuLabel: "MOS 6502",
  defaultSyntax: "standard",
  roms: [
    { componentId: "monitor", description: "KIM-1 monitor", file: "kim1-monitor.rom" },
    { componentId: "charset", description: "Character set", file: "kim1-chars.rom", optional: true },
  ],
} as unknown as MachineConfig;

function renderDialog(overrides: Partial<Parameters<typeof RomUploadDialog>[0]> = {}) {
  const onCancel = jest.fn();
  const onRomLoaded = jest.fn();
  render(
    <RomUploadDialog
      config={config}
      missingRoms={["monitor"]}
      onRomLoaded={onRomLoaded}
      onCancel={onCancel}
      {...overrides}
    />,
  );
  return { onCancel, onRomLoaded };
}

describe("RomUploadDialog, with a ROM missing", () => {
  // Each slot's input was "Choose file" to a screen reader, and so was the next slot's.
  it("names each slot's file input for the ROM it takes", async () => {
    renderDialog();

    // The slots are listed once the browser's own ROMs have been looked up.
    expect(await screen.findByLabelText("ROM file for KIM-1 monitor")).toHaveAttribute("type", "file");
    fireEvent.click(screen.getByRole("button", { name: "Show all ROM slots" }));
    expect(await screen.findByLabelText("ROM file for Character set")).toHaveAttribute("type", "file");
  });

  it("offers a Cancel button", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderDialog();

    const cancel = await screen.findByRole("button", { name: "Cancel" });
    await user.click(cancel);

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("dismisses on Escape", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderDialog();

    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("dismisses on a backdrop click", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderDialog();

    const dialog = await screen.findByRole("dialog");
    const backdrop = dialog.parentElement;
    expect(backdrop).not.toBeNull();

    await user.click(backdrop!);

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("does not dismiss when the click lands inside the dialog", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderDialog();

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("heading", { name: "ROM Files Required" }));

    expect(onCancel).not.toHaveBeenCalled();
  });

  it("is announced as a modal dialog", async () => {
    renderDialog();

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    // Labelled by its own heading, so a screen reader says what it is asking for.
    expect(dialog).toHaveAccessibleName("ROM Files Required");
  });

  it("keeps focus inside itself", async () => {
    const user = userEvent.setup();

    // `useFocusTrap` filters its candidates on `offsetParent !== null`, and jsdom
    // does no layout so that is always null — without this the trap sees zero
    // focusable elements and correctly does nothing. Same accommodation the
    // hook's own suite makes (core/hooks/__tests__/useFocusTrap.test.ts:10).
    const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
    Object.defineProperty(HTMLElement.prototype, "offsetParent", {
      get() {
        return document.body;
      },
      configurable: true,
    });

    try {
      render(
        <>
          <button type="button">outside before</button>
          <RomUploadDialog
            config={config}
            missingRoms={["monitor"]}
            onRomLoaded={jest.fn()}
            onCancel={jest.fn()}
          />
          <button type="button">outside after</button>
        </>,
      );

      const dialog = await screen.findByRole("dialog");

      // Tab a good few times; every stop must still be inside the dialog. Before
      // the fix only 1 of 73 focusable elements on the page was in the overlay.
      for (let i = 0; i < 12; i++) {
        await user.tab();
        expect(dialog.contains(document.activeElement)).toBe(true);
      }
    } finally {
      if (offsetParent) Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParent);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetParent;
    }
  });
});

describe("RomUploadDialog, with nothing missing", () => {
  it("still closes itself rather than calling onCancel", async () => {
    const user = userEvent.setup();
    const onCancel = jest.fn();

    // `showAll` is internal, so the no-missing case is reached by passing an
    // empty `missingRoms`; the dialog then renders nothing at all.
    const { container } = render(
      <RomUploadDialog config={config} missingRoms={[]} onRomLoaded={jest.fn()} onCancel={onCancel} />,
    );

    expect(container).toBeEmptyDOMElement();
    await user.keyboard("{Escape}");
    expect(onCancel).not.toHaveBeenCalled();
  });
});

/*
 * An uploaded ROM is saved and run whatever its length. A wrong variant, a
 * 4 KB Level I ROM in the 12 KB Level II slot, gives a machine that does not
 * boot and nothing to say why. The dialog says what the image's size is and
 * what the slot's is, and loads it all the same.
 */
describe("RomUploadDialog, given an image that is not the size of its slot", () => {
  const trs80 = {
    id: "trs80-model1",
    name: "TRS-80 Model I",
    components: [{ type: "generic-rom", id: "rom", config: { start: "0x0000", size: "0x3000" } }],
    roms: [{ componentId: "rom", description: "Level II BASIC ROM (12KB)", file: "trs80-level2.rom" }],
  } as unknown as MachineConfig;
  const toasts = () => useToastStore.getState().toasts.map((toast) => [toast.type, toast.message]);
  /** The slot's file input, once the dialog has looked up what each slot holds. */
  const picker = () =>
    waitFor(() => {
      const input = document.querySelector<HTMLInputElement>("input[type='file']");
      if (!input) throw new Error("the slot has no file input yet");
      return input;
    });

  beforeEach(() => useToastStore.setState({ toasts: [] }));

  it("says both sizes, and still loads it", async () => {
    const { onRomLoaded } = renderDialog({ config: trs80, missingRoms: ["rom"] });
    await screen.findByRole("dialog");

    fireEvent.change(await picker(), { target: { files: [new File([new Uint8Array(4096)], "level1.rom")] } });

    await waitFor(() => expect(onRomLoaded).toHaveBeenCalledTimes(1));
    expect(onRomLoaded.mock.calls[0]![0]).toBe("rom");
    expect(onRomLoaded.mock.calls[0]![1]).toHaveLength(4096);
    expect(toasts()).toEqual([["info", "Level II BASIC ROM (12KB): the image is 4,096 bytes and the ROM holds 12,288. The rest of it reads FFH."]]);
  });

  it("says nothing of an image that is the slot's size", async () => {
    const { onRomLoaded } = renderDialog({ config: trs80, missingRoms: ["rom"] });
    await screen.findByRole("dialog");

    fireEvent.change(await picker(), { target: { files: [new File([new Uint8Array(0x3000)], "level2.rom")] } });

    await waitFor(() => expect(onRomLoaded).toHaveBeenCalledTimes(1));
    expect(toasts()).toEqual([]);
  });

  it("takes a ROM image whatever its file is called: dumps are named for chips, and some have no extension at all", async () => {
    renderDialog({ config: trs80, missingRoms: ["rom"] });
    await screen.findByRole("dialog");

    // The picker offered .bin and .rom alone, and greyed out a file named 901226-01.u3 or kernal.
    expect((await picker()).getAttribute("accept")).toBeNull();
  });
});
