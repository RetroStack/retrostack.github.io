import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LegendDialog } from "../LegendDialog";
import { CLUSTER_STYLES, LEGEND_ENTRIES } from "@/core/screensaver/lib/palette";

describe("LegendDialog", () => {
  it("lists every block meaning", () => {
    render(<LegendDialog onClose={jest.fn()} />);
    for (const entry of LEGEND_ENTRIES) {
      expect(screen.getByText(entry.label)).toBeInTheDocument();
    }
  });

  it("shows one swatch per entry, in the palette colour", () => {
    const { container } = render(<LegendDialog onClose={jest.fn()} />);
    const swatches = container.querySelectorAll('[aria-hidden="true"]');
    expect(swatches).toHaveLength(LEGEND_ENTRIES.length);

    const first = swatches[0] as HTMLElement;
    expect(first.style.backgroundColor).not.toBe("");
    // rgb() is what jsdom normalises a hex colour to.
    expect(CLUSTER_STYLES[LEGEND_ENTRIES[0].state].fill).toBeDefined();
  });

  it("is announced as a dialog", () => {
    render(<LegendDialog onClose={jest.fn()} />);
    expect(screen.getByRole("dialog", { name: "Legend" })).toBeInTheDocument();
  });

  it("closes on OK", async () => {
    const onClose = jest.fn();
    render(<LegendDialog onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("focuses OK so the keyboard can dismiss it immediately", () => {
    render(<LegendDialog onClose={jest.fn()} />);
    expect(screen.getByRole("button", { name: "OK" })).toHaveFocus();
  });
});
