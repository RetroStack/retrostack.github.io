/**
 * The focus trap and a field with `autoFocus`.
 *
 * A dialog built around a field gives the field `autoFocus`. React focuses
 * it as it mounts, which is before any effect runs, and the trap noted what
 * had the focus in an effect: it took the field for the element to go back
 * to. When the dialog closed, the focus went to a field that was gone, which
 * is to say nowhere.
 */
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "@/core/components/Modal";
import { useFocusTrap } from "../useFocusTrap";

/** A dialog that is mounted when it opens. */
function MountedWhenOpen({ onClose }: { onClose: () => void }) {
  const ref = useFocusTrap<HTMLDivElement>({ isActive: true });
  return (
    <div ref={ref} role="dialog" aria-label="Rename">
      <input autoFocus aria-label="Name" />
      <button onClick={onClose}>Close</button>
    </div>
  );
}

/** A dialog that is always mounted and draws nothing while it is closed, as the core Modal is. */
function AlwaysMounted({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useFocusTrap<HTMLDivElement>({ isActive: open });
  if (!open) return null;
  return (
    <div ref={ref} role="dialog" aria-label="Rename">
      <input autoFocus aria-label="Name" />
      <button onClick={onClose}>Close</button>
    </div>
  );
}

function Host({ kind }: { kind: "mounted" | "always" | "modal" }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <button onClick={() => setOpen(true)}>Open from elsewhere</button>
      {kind === "mounted" && open && <MountedWhenOpen onClose={close} />}
      {kind === "always" && <AlwaysMounted open={open} onClose={close} />}
      {kind === "modal" && (
        <Modal isOpen={open} onClose={close} ariaLabel="Rename">
          <input autoFocus aria-label="Name" />
          <button onClick={close}>Close</button>
        </Modal>
      )}
    </>
  );
}

// jsdom lays nothing out, so nothing has an `offsetParent`, which is how the trap tells what can be seen.
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentNode;
    },
  });
});
afterAll(() => {
  if (original) Object.defineProperty(HTMLElement.prototype, "offsetParent", original);
});

describe.each([
  ["a dialog mounted when it opens", "mounted"],
  ["a dialog that is always mounted", "always"],
  ["the core Modal", "modal"],
] as const)("%s, around a field with autoFocus", (_name, kind) => {
  it("gives the focus back to what opened it", async () => {
    const user = userEvent.setup();
    render(<Host kind={kind} />);
    const opener = screen.getByRole("button", { name: "Open" });

    await user.click(opener);
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("gives it back to this opening's opener, not the first one's", async () => {
    const user = userEvent.setup();
    render(<Host kind={kind} />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    const elsewhere = screen.getByRole("button", { name: "Open from elsewhere" });

    await user.click(elsewhere);
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(elsewhere).toHaveFocus();
  });
});
