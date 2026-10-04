import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { SlideOver } from "@/core/components/SlideOver";

function Harness({ onPageKey = () => undefined }: { onPageKey?: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open helper</button>
      <button onClick={() => onPageKey("clicked")}>Page button</button>
      <SlideOver isOpen={open} onClose={() => setOpen(false)} title="Helper">
        <input aria-label="Ask" />
      </SlideOver>
    </>
  );
}

describe("SlideOver", () => {
  it("is out of reach while closed, and a labelled, non-modal panel while open", () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog", { name: "Helper" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open helper" }));

    const panel = screen.getByRole("dialog", { name: "Helper" });
    expect(panel).toHaveAttribute("aria-modal", "false");
    expect(panel).not.toHaveAttribute("inert");
  });

  it("takes focus when it opens, and gives it back when Escape closes it", () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open helper" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "Helper" })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Ask" }), { key: "Escape" });

    expect(screen.queryByRole("dialog", { name: "Helper" })).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("keeps the keys typed in it from the page's shortcuts", () => {
    const pageShortcut = jest.fn();
    window.addEventListener("keydown", pageShortcut);
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Open helper" }));

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Ask" }), { key: "z", ctrlKey: true });
    fireEvent.keyDown(screen.getByRole("button", { name: "Page button" }), { key: "z", ctrlKey: true });

    expect(pageShortcut).toHaveBeenCalledTimes(1);
    window.removeEventListener("keydown", pageShortcut);
  });

  it("leaves the page scrolling and clickable beside it", () => {
    const onPageKey = jest.fn();
    render(<Harness onPageKey={onPageKey} />);
    fireEvent.click(screen.getByRole("button", { name: "Open helper" }));

    fireEvent.click(screen.getByRole("button", { name: "Page button" }));

    expect(onPageKey).toHaveBeenCalledWith("clicked");
    expect(document.body.style.overflow).toBe("");
    expect(screen.getByRole("dialog", { name: "Helper" })).toBeInTheDocument();
  });
});
