/**
 * The bottom sheet: what holds its content to the sheet's height, and what a
 * dialog owes whoever opens it - a way out that can be seen, and the focus.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { BottomSheet } from "../BottomSheet";

function Host({ title = "Characters", ...props }: Partial<React.ComponentProps<typeof BottomSheet>>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open the sheet</button>
      <BottomSheet isOpen={open} onClose={() => setOpen(false)} title={title} {...props}>
        <button>First thing in the sheet</button>
        <button>Last thing in the sheet</button>
      </BottomSheet>
    </>
  );
}

const sheet = () => screen.getByRole("dialog", { hidden: true });

/*
 * The sheet has a height and its content was told to take what is left of it
 * and scroll. But the sheet was not a flex container, so "what is left" meant
 * nothing: the content was as tall as it liked, ran off the bottom of the
 * screen and never scrolled. A long sidebar's last rows, and the assistant's
 * message box after a few answers, could not be reached on a phone.
 */
describe("the sheet's content", () => {
  it("is held to the sheet's height, and scrolls inside it", () => {
    render(<Host />);
    const content = screen.getByText("First thing in the sheet").parentElement!;

    expect(sheet()).toHaveClass("flex", "flex-col");
    expect(content).toHaveClass("flex-1", "min-h-0", "overflow-y-auto");
  });

  it("keeps clear of the home indicator with a class that exists", () => {
    render(<Host />);
    const content = screen.getByText("First thing in the sheet").parentElement!;

    // `pb-safe` was never defined anywhere; `safe-bottom` is the site's own.
    expect(content).toHaveClass("safe-bottom");
    expect(content).not.toHaveClass("pb-safe");
  });

  it("takes the classes a caller gives it for laying its own content out", () => {
    render(<Host contentClassName="flex flex-col" />);

    expect(screen.getByText("First thing in the sheet").parentElement).toHaveClass("flex", "flex-col", "min-h-0");
  });
});

describe("the way out of the sheet", () => {
  it("has a button that says what it does", () => {
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: "Open the sheet" }));

    fireEvent.click(within(sheet()).getByRole("button", { name: "Close Characters" }));

    expect(sheet()).toHaveAttribute("aria-hidden", "true");
  });

  it("has it without a title too", () => {
    render(<Host title="" />);
    fireEvent.click(screen.getByRole("button", { name: "Open the sheet" }));

    expect(within(sheet()).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});

describe("the focus", () => {
  // jsdom lays nothing out, so nothing has an `offsetParent`, which is how the trap tells what can be seen.
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, "offsetParent", { configurable: true, get(this: HTMLElement) { return this.parentNode; } });
  });
  afterAll(() => {
    if (original) Object.defineProperty(HTMLElement.prototype, "offsetParent", original);
  });

  it("goes into the sheet when it opens, and back to what opened it when it closes", async () => {
    render(<Host />);
    const opener = screen.getByRole("button", { name: "Open the sheet" });
    opener.focus();

    fireEvent.click(opener);
    await waitFor(() => expect(sheet().contains(document.activeElement)).toBe(true));

    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.activeElement).toBe(opener);
  });

  it("stays in the sheet under Tab, where it used to go on to the page behind", async () => {
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: "Open the sheet" }));
    await waitFor(() => expect(sheet().contains(document.activeElement)).toBe(true));
    const last = screen.getByRole("button", { name: "Last thing in the sheet" });
    last.focus();

    fireEvent.keyDown(last, { key: "Tab" });

    // Round to the first thing in the sheet, not on to the page.
    expect(sheet().contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(last);
  });
});

describe("the accent beside the title", () => {
  it("is a class the stylesheet has, not one put together at run time", () => {
    render(<Host accentColor="retro-cyan" />);

    // `bg-${accentColor}` is a string Tailwind never sees, so the class had no rule behind it.
    expect(sheet().querySelector(".bg-retro-cyan")).not.toBeNull();
  });
});
