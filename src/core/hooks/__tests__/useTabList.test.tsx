/**
 * useTabList: a strip of tabs that says which tab is chosen, is one stop for
 * the Tab key, and moves with the arrow keys.
 */
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { useTabList, type TabListTab } from "../useTabList";

const TABS: TabListTab[] = [{ id: "source" }, { id: "fuses" }, { id: "jedec", disabled: true }, { id: "pins" }];

interface StripProps {
  tabs?: TabListTab[];
  first?: string;
  idPrefix?: string;
  orientation?: "horizontal" | "vertical";
  onSelect?: (id: string) => void;
}

function Strip({ tabs = TABS, first = "source", idPrefix, orientation, onSelect }: StripProps) {
  const [active, setActive] = useState(first);
  const select = (id: string) => {
    setActive(id);
    onSelect?.(id);
  };
  const { tabListProps, getTabProps, getPanelProps } = useTabList({ tabs, activeTab: active, onSelect: select, idPrefix, orientation });
  return (
    <div>
      <div {...tabListProps} aria-label="Output">
        {tabs.map((tab) => (
          <button key={tab.id} {...getTabProps(tab.id)} disabled={tab.disabled} onClick={() => select(tab.id)}>
            {tab.id}
          </button>
        ))}
      </div>
      <div {...getPanelProps(active)}>Showing {active}</div>
    </div>
  );
}

const tab = (name: string) => screen.getByRole("tab", { name });
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

describe("useTabList", () => {
  it("makes the strip a tablist of tabs, one of them selected", () => {
    render(<Strip />);

    expect(screen.getByRole("tablist", { name: "Output" })).toHaveAttribute("aria-orientation", "horizontal");
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(tab("source")).toHaveAttribute("aria-selected", "true");
    expect(tab("fuses")).toHaveAttribute("aria-selected", "false");
  });

  it("is one stop for the Tab key: the selected tab's", () => {
    render(<Strip first="fuses" />);

    expect(tab("fuses")).toHaveAttribute("tabindex", "0");
    expect(tab("source")).toHaveAttribute("tabindex", "-1");
    expect(tab("pins")).toHaveAttribute("tabindex", "-1");
  });

  it("names the panel by its tab, and the tab by the panel it controls", () => {
    // TabbedPanel pointed aria-labelledby at an id no element had.
    render(<Strip />);
    const panel = screen.getByRole("tabpanel", { name: "source" });

    expect(panel).toHaveTextContent("Showing source");
    expect(tab("source")).toHaveAttribute("aria-controls", panel.id);
  });

  it("moves and selects with the arrow keys, taking the focus along", () => {
    const onSelect = jest.fn();
    render(<Strip onSelect={onSelect} />);
    tab("source").focus();

    press("ArrowRight");

    expect(onSelect).toHaveBeenLastCalledWith("fuses");
    expect(tab("fuses")).toHaveFocus();
    expect(tab("fuses")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Showing fuses");

    press("ArrowLeft");
    expect(tab("source")).toHaveFocus();
  });

  it("passes over a disabled tab", () => {
    render(<Strip first="fuses" />);
    tab("fuses").focus();

    press("ArrowRight");

    expect(tab("pins")).toHaveFocus();
    expect(tab("jedec")).toHaveAttribute("aria-selected", "false");
  });

  it("wraps at both ends", () => {
    render(<Strip />);
    tab("source").focus();

    press("ArrowLeft");
    expect(tab("pins")).toHaveFocus();

    press("ArrowRight");
    expect(tab("source")).toHaveFocus();
  });

  it("goes to the first and the last tab on Home and End", () => {
    render(<Strip first="fuses" />);
    tab("fuses").focus();

    press("End");
    expect(tab("pins")).toHaveFocus();

    press("Home");
    expect(tab("source")).toHaveFocus();
  });

  it("leaves up and down to the browser on a strip that runs across, so the page still scrolls", () => {
    const onSelect = jest.fn();
    render(<Strip onSelect={onSelect} />);
    tab("source").focus();

    const down = fireEvent.keyDown(tab("source"), { key: "ArrowDown" });
    const up = fireEvent.keyDown(tab("source"), { key: "ArrowUp" });

    // Not prevented, and nothing selected.
    expect([down, up]).toEqual([true, true]);
    expect(onSelect).not.toHaveBeenCalled();
    expect(tab("source")).toHaveFocus();
  });

  it("moves with up and down on a strip that runs down, and leaves left and right alone", () => {
    const onSelect = jest.fn();
    render(<Strip orientation="vertical" onSelect={onSelect} />);
    expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");
    tab("source").focus();

    press("ArrowDown");
    expect(tab("fuses")).toHaveFocus();
    press("ArrowUp");
    expect(tab("source")).toHaveFocus();

    onSelect.mockClear();
    expect(fireEvent.keyDown(tab("source"), { key: "ArrowRight" })).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("leaves every other key alone", () => {
    const onSelect = jest.fn();
    render(<Strip onSelect={onSelect} />);
    tab("source").focus();

    const notPrevented = fireEvent.keyDown(tab("source"), { key: "a" });

    expect(notPrevented).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("gives two strips on one page ids of their own", () => {
    render(
      <>
        <Strip />
        <Strip />
      </>,
    );

    const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
    expect(ids.length).toBe(10);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("builds its ids on a given prefix, for a strip whose ids are already known by name", () => {
    render(<Strip idPrefix="gal" />);

    expect(tab("fuses")).toHaveAttribute("id", "gal-tab-fuses");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("id", "gal-panel-source");
  });

  it("does nothing where every tab is disabled", () => {
    const onSelect = jest.fn();
    render(<Strip tabs={[{ id: "a", disabled: true }]} first="a" onSelect={onSelect} />);

    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });

    expect(onSelect).not.toHaveBeenCalled();
  });
});
