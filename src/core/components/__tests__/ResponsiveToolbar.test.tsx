/**
 * ResponsiveToolbar Component Tests
 *
 * Focused on the custom-item support that lets a toolbar carry controls which
 * are not a single icon button — a machine selector, a nested menu, a group of
 * transport buttons. The guarantee these tests protect is that such a control is
 * never dropped: it renders inline when it fits, and moves into the overflow
 * menu when it does not.
 */
import { render, screen, fireEvent } from "@testing-library/react";
import { ResponsiveToolbar, type ToolbarItem } from "../ResponsiveToolbar";

/**
 * jsdom reports every element as 0x0 and has no ResizeObserver, so the collapse
 * maths always sees a zero-width container. `setWidth` fixes a container width
 * so a test can choose between "everything fits" and "nothing fits".
 */
function setWidth(width: number) {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    value: width,
  });
}

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  setWidth(0);
});

const icon = <svg data-testid="icon" />;

describe("ResponsiveToolbar", () => {
  describe("custom items", () => {
    const customItem: ToolbarItem = {
      type: "custom",
      id: "machine",
      label: "Machine",
      content: <button type="button">Pick machine</button>,
      width: 160,
      priority: 2,
    };

    it("renders a custom control inline when there is room", () => {
      setWidth(1200);
      render(<ResponsiveToolbar actions={[customItem]} />);

      expect(screen.getByRole("button", { name: "Pick machine" })).toBeInTheDocument();
    });

    it("gives the inline custom control its accessible name", () => {
      setWidth(1200);
      render(<ResponsiveToolbar actions={[customItem]} />);

      expect(screen.getByLabelText("Machine")).toBeInTheDocument();
    });

    it("moves a custom control into the overflow menu when the toolbar is too narrow", () => {
      setWidth(60);
      const actions: ToolbarItem[] = [
        { id: "a", label: "Action A", icon, priority: 3 },
        { id: "b", label: "Action B", icon, priority: 3 },
        customItem,
      ];
      render(<ResponsiveToolbar actions={actions} minVisibleItems={2} />);

      // Not inline any more...
      expect(screen.queryByRole("button", { name: "Pick machine" })).not.toBeInTheDocument();

      // ...but still reachable through the overflow menu, rather than dropped.
      fireEvent.click(screen.getByRole("button", { name: "More actions" }));
      expect(screen.getByRole("button", { name: "Pick machine" })).toBeInTheDocument();
    });

    it("renders overflowContent in the menu when it differs from the inline content", () => {
      setWidth(60);
      const actions: ToolbarItem[] = [
        { id: "a", label: "Action A", icon, priority: 3 },
        { id: "b", label: "Action B", icon, priority: 3 },
        {
          ...customItem,
          overflowContent: <button type="button">Compact machine</button>,
        } as ToolbarItem,
      ];
      render(<ResponsiveToolbar actions={actions} minVisibleItems={2} />);

      fireEvent.click(screen.getByRole("button", { name: "More actions" }));
      expect(screen.getByRole("button", { name: "Compact machine" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Pick machine" })).not.toBeInTheDocument();
    });

    it("collapses the widest low-priority custom control before a high-priority action", () => {
      setWidth(120);
      const actions: ToolbarItem[] = [
        { id: "essential", label: "Essential", icon, priority: 3 },
        { id: "also-essential", label: "Also essential", icon, priority: 3 },
        { ...customItem, priority: 0 } as ToolbarItem,
      ];
      render(<ResponsiveToolbar actions={actions} minVisibleItems={2} />);

      // The two priority-3 actions keep their places.
      expect(screen.getByRole("button", { name: "Essential" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Also essential" })).toBeInTheDocument();
      // The priority-0 custom control is the one that gave way.
      expect(screen.queryByRole("button", { name: "Pick machine" })).not.toBeInTheDocument();
    });
  });

  describe("actions", () => {
    it("keeps rendering plain icon actions", () => {
      setWidth(1200);
      render(<ResponsiveToolbar actions={[{ id: "save", label: "Save", icon, onClick: jest.fn() }]} />);

      expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    });

    it("runs an action's onClick", () => {
      setWidth(1200);
      const onClick = jest.fn();
      render(<ResponsiveToolbar actions={[{ id: "save", label: "Save", icon, onClick }]} />);

      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("does not run a disabled action", () => {
      setWidth(1200);
      const onClick = jest.fn();
      render(<ResponsiveToolbar actions={[{ id: "save", label: "Save", icon, onClick, disabled: true }]} />);

      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(onClick).not.toHaveBeenCalled();
    });
  });
});
