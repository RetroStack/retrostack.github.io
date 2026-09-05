/** @jest-environment jsdom */

/**
 * Three shared controls that were only partly covered: the tooltip every
 * toolbar button wraps, the tag input in every metadata form, and the overflow
 * menu behind every card's three-dot button.
 *
 * The tooltip's untested half was the part that matters most — it portals to
 * `document.body`, so nothing unmounts it when an overlay opens on top; the
 * global click/scroll/Escape listeners are the only thing that stops a tooltip
 * sticking over a modal.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { OverflowMenu } from "../OverflowMenu";
import { TagInput } from "../TagInput";
import { Tooltip } from "../Tooltip";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

describe("Tooltip", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function hover(element: HTMLElement, delay = 300) {
    fireEvent.mouseEnter(element);
    act(() => {
      jest.advanceTimersByTime(delay);
    });
  }

  it("waits before it appears, so a pointer crossing a toolbar does not flash six tooltips", () => {
    render(
      <Tooltip content="Save">
        <button type="button">Save</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button");

    fireEvent.mouseEnter(trigger);
    act(() => {
      jest.advanceTimersByTime(250);
    });
    expect(screen.queryByRole("tooltip")).toBeNull();

    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(screen.getByRole("tooltip")).toHaveTextContent("Save");
  });

  it("takes a delay of its own", () => {
    render(
      <Tooltip content="Save" delay={0}>
        <button type="button">Save</button>
      </Tooltip>,
    );

    hover(screen.getByRole("button"), 0);

    expect(screen.getByRole("tooltip")).toBeInTheDocument();
  });

  it("hides again when the pointer leaves, and cancels a pending show", () => {
    render(
      <Tooltip content="Save">
        <button type="button">Save</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button");

    fireEvent.mouseEnter(trigger);
    fireEvent.mouseLeave(trigger);
    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("appears on focus too, for a keyboard user", () => {
    render(
      <Tooltip content="Save">
        <button type="button">Save</button>
      </Tooltip>,
    );

    fireEvent.focus(screen.getByRole("button"));
    act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(screen.getByRole("tooltip")).toBeInTheDocument();

    fireEvent.blur(screen.getByRole("button"));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("shows a keyboard shortcut alongside a text tooltip", () => {
    render(
      <Tooltip content="Save" shortcut="Ctrl+S">
        <button type="button">Save</button>
      </Tooltip>,
    );

    hover(screen.getByRole("button"));

    expect(screen.getByRole("tooltip")).toHaveTextContent("Ctrl+S");
  });

  it("takes rich content, and then leaves the shortcut to the content itself", () => {
    render(
      <Tooltip content={<div>a preview</div>} shortcut="Ctrl+S">
        <button type="button">Save</button>
      </Tooltip>,
    );

    hover(screen.getByRole("button"));

    expect(screen.getByText("a preview")).toBeInTheDocument();
    expect(screen.getByRole("tooltip")).not.toHaveTextContent("Ctrl+S");
  });

  it("gets out of the way of a click, a scroll, Escape, or the window losing focus", () => {
    for (const dismiss of [
      () => fireEvent.click(document.body),
      () => fireEvent.scroll(document),
      () => fireEvent.keyDown(document, { key: "Escape" }),
      () => fireEvent.blur(window),
    ]) {
      const { unmount } = render(
        <Tooltip content="Save">
          <button type="button">Save</button>
        </Tooltip>,
      );

      hover(screen.getByRole("button"));
      expect(screen.getByRole("tooltip")).toBeInTheDocument();

      // It portals to the body, so nothing unmounts it when a modal opens over
      // the trigger; these listeners are the only thing that clears it.
      act(() => dismiss());
      expect(screen.queryByRole("tooltip")).toBeNull();

      unmount();
    }
  });

  it("stays quiet when it is disabled", () => {
    render(
      <Tooltip content="Save" disabled>
        <button type="button">Save</button>
      </Tooltip>,
    );

    hover(screen.getByRole("button"));

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("positions itself where it is asked to, in all four directions", () => {
    for (const position of ["top", "bottom", "left", "right"] as const) {
      const { unmount } = render(
        <Tooltip content="Save" position={position}>
          <button type="button">Save</button>
        </Tooltip>,
      );

      hover(screen.getByRole("button"));

      // jsdom rects are all zero, so the flip logic resolves the same way every
      // time; what is asserted is that each direction renders and is placed
      // rather than left at the document origin.
      const tooltip = screen.getByRole("tooltip");
      expect(tooltip.style.top).not.toBe("");
      expect(tooltip.style.left).not.toBe("");

      unmount();
    }
  });
});

describe("TagInput", () => {
  function mount(tags: string[] = [], props: Partial<React.ComponentProps<typeof TagInput>> = {}) {
    const onTagsChange = jest.fn();
    render(<TagInput tags={tags} onTagsChange={onTagsChange} {...props} />);
    return { onTagsChange, input: screen.getByRole("textbox") };
  }

  it("turns typing into a tag on Enter", () => {
    const { onTagsChange, input } = mount();

    fireEvent.change(input, { target: { value: "8-bit" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onTagsChange).toHaveBeenCalledWith(["8-bit"]);
  });

  it("turns typing into a tag on a comma, whether typed or pasted", () => {
    const { onTagsChange, input } = mount();

    fireEvent.change(input, { target: { value: "commodore" } });
    fireEvent.keyDown(input, { key: "," });
    expect(onTagsChange).toHaveBeenLastCalledWith(["commodore"]);

    fireEvent.change(input, { target: { value: "atari," } });
    expect(onTagsChange).toHaveBeenLastCalledWith(["atari"]);
  });

  it("trims, and refuses whitespace on its own", () => {
    const { onTagsChange, input } = mount();

    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onTagsChange).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "  spaced  " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onTagsChange).toHaveBeenCalledWith(["spaced"]);
  });

  it("refuses a duplicate whatever its case", () => {
    const { onTagsChange, input } = mount(["Commodore"]);

    fireEvent.change(input, { target: { value: "commodore" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onTagsChange).not.toHaveBeenCalled();
  });

  it("removes a tag on a click and on Enter or Space", () => {
    const { onTagsChange } = mount(["8-bit", "commodore"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove tag: 8-bit" }));
    expect(onTagsChange).toHaveBeenLastCalledWith(["commodore"]);

    fireEvent.keyDown(screen.getByRole("button", { name: "Remove tag: commodore" }), { key: "Enter" });
    expect(onTagsChange).toHaveBeenLastCalledWith(["8-bit"]);

    fireEvent.keyDown(screen.getByRole("button", { name: "Remove tag: commodore" }), { key: " " });
    expect(onTagsChange).toHaveBeenLastCalledWith(["8-bit"]);
  });

  it("takes the last tag back on backspace in an empty box", () => {
    const { onTagsChange, input } = mount(["8-bit", "commodore"]);

    fireEvent.keyDown(input, { key: "Backspace" });

    expect(onTagsChange).toHaveBeenCalledWith(["8-bit"]);
  });

  it("leaves the tags alone when backspace has text to delete instead", () => {
    const { onTagsChange, input } = mount(["8-bit"]);

    fireEvent.change(input, { target: { value: "co" } });
    fireEvent.keyDown(input, { key: "Backspace" });

    expect(onTagsChange).not.toHaveBeenCalled();
  });

  it("stops offering the box once the limit is reached", () => {
    const onTagsChange = jest.fn();
    const { rerender } = render(<TagInput tags={["a"]} onTagsChange={onTagsChange} maxTags={2} />);
    expect(screen.getByRole("textbox")).toBeInTheDocument();

    rerender(<TagInput tags={["a", "b"]} onTagsChange={onTagsChange} maxTags={2} />);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("drops its placeholder once there is something to see", () => {
    const { rerender } = render(<TagInput tags={[]} onTagsChange={jest.fn()} placeholder="Add tags..." />);
    expect(screen.getByPlaceholderText("Add tags...")).toBeInTheDocument();

    rerender(<TagInput tags={["a"]} onTagsChange={jest.fn()} placeholder="Add tags..." />);
    expect(screen.queryByPlaceholderText("Add tags...")).toBeNull();
  });
});

describe("OverflowMenu", () => {
  it("opens on the trigger and runs the item that is chosen", () => {
    const onClick = jest.fn();
    render(<OverflowMenu items={[{ id: "rename", label: "Rename", onClick }]} />);

    expect(screen.queryByRole("menuitem")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));

    expect(onClick).toHaveBeenCalled();
    // A menu that stays open over the thing it just changed hides the result.
    expect(screen.queryByRole("menuitem")).toBeNull();
  });

  it("acts on Enter and Space, for a keyboard user", () => {
    const onClick = jest.fn();
    render(<OverflowMenu items={[{ id: "rename", label: "Rename", onClick }]} />);

    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    fireEvent.keyDown(screen.getByRole("menuitem"), { key: "Enter" });
    expect(onClick).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    fireEvent.keyDown(screen.getByRole("menuitem"), { key: " " });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("refuses a disabled item, by click and by key", () => {
    const onClick = jest.fn();
    render(<OverflowMenu items={[{ id: "delete", label: "Delete", onClick, disabled: true }]} />);

    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    const item = screen.getByRole("menuitem", { name: "Delete" });
    fireEvent.click(item);
    fireEvent.keyDown(item, { key: "Enter" });

    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders a link as a link, so it can be opened in a new tab", () => {
    render(<OverflowMenu items={[{ id: "docs", label: "Docs", href: "/resources" }]} />);

    fireEvent.click(screen.getByRole("button", { name: "More options" }));

    expect(screen.getByRole("menuitem", { name: "Docs" })).toHaveAttribute("href", "/resources");
  });

  it("falls back to a button for a disabled link", () => {
    render(<OverflowMenu items={[{ id: "docs", label: "Docs", href: "/resources", disabled: true }]} />);

    fireEvent.click(screen.getByRole("button", { name: "More options" }));

    // A disabled anchor is still clickable; only a button can actually refuse.
    expect(screen.getByRole("menuitem", { name: "Docs" })).toBeDisabled();
  });

  it("draws separators and hosts a control that brings its own markup", () => {
    render(
      <OverflowMenu
        items={[
          { id: "a", label: "Rename", onClick: jest.fn() },
          { type: "separator", id: "sep" },
          { type: "custom", id: "zoom", content: <input aria-label="Zoom" /> },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "More options" }));

    expect(screen.getByRole("separator", { hidden: true })).toBeInTheDocument();
    expect(screen.getByLabelText("Zoom")).toBeInTheDocument();
  });

  it("renders nothing at all when only separators are left", () => {
    const { container } = render(<OverflowMenu items={[{ type: "separator", id: "sep" }]} />);

    // An empty three-dot button is a promise of actions that do not exist.
    expect(container).toBeEmptyDOMElement();
  });

  it("takes a trigger and a label of its own", () => {
    render(
      <OverflowMenu
        items={[{ id: "a", label: "Rename", onClick: jest.fn() }]}
        trigger={<span>Actions</span>}
        label="Card actions"
        align="left"
      />,
    );

    expect(screen.getByRole("button", { name: "Card actions" })).toBeInTheDocument();
    expect(screen.getByText("Actions")).toBeInTheDocument();
  });
});
