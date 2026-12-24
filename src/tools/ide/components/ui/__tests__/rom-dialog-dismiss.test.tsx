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
import { render, screen, within } from "@testing-library/react";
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
