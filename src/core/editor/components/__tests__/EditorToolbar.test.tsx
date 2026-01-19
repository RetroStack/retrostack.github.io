/**
 * EditorToolbar Component Tests
 *
 * Tests for the configuration-driven toolbar component supporting
 * vertical/horizontal layouts, collapsible sections, and custom content.
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorToolbar } from "../EditorToolbar";
import type { ToolbarSectionConfig } from "@/core/editor/lib/toolbarTypes";

// Mock ToolbarButton to simplify testing
jest.mock("@/core/editor/components/ToolbarButton", () => ({
  ToolbarButton: ({
    onClick,
    disabled,
    tooltip,
    children,
    ariaLabel,
  }: {
    onClick: () => void;
    disabled?: boolean;
    tooltip: string;
    children: React.ReactNode;
    ariaLabel?: string;
  }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      title={tooltip}
      aria-label={ariaLabel || tooltip}
      data-testid="toolbar-button"
    >
      {children}
    </button>
  ),
}));

// Mock ToolbarSeparator to simplify testing
jest.mock("@/core/editor/components/ToolbarSeparator", () => ({
  ToolbarSeparator: ({ orientation }: { orientation?: string }) => (
    <hr data-orientation={orientation} data-testid="toolbar-separator" />
  ),
}));

// Mock ChevronDownIcon
jest.mock("@/core/components/icons/UIIcons", () => ({
  ChevronDownIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-icon" className={className} />
  ),
}));

describe("EditorToolbar", () => {
  // Helper function to create a basic section config
  const createSection = (
    id: string,
    overrides: Partial<ToolbarSectionConfig> = {}
  ): ToolbarSectionConfig => ({
    id,
    title: `Section ${id}`,
    items: [
      {
        id: `${id}-item-1`,
        label: `Item 1 in ${id}`,
        tooltip: `Tooltip for item 1 in ${id}`,
        icon: <span>Icon1</span>,
        onClick: jest.fn(),
      },
      {
        id: `${id}-item-2`,
        label: `Item 2 in ${id}`,
        tooltip: `Tooltip for item 2 in ${id}`,
        icon: <span>Icon2</span>,
        onClick: jest.fn(),
      },
    ],
    ...overrides,
  });

  describe("Rendering", () => {
    it("renders with role toolbar", () => {
      render(<EditorToolbar sections={[createSection("test")]} />);
      expect(screen.getByRole("toolbar")).toBeInTheDocument();
    });

    it("uses provided aria-label", () => {
      render(
        <EditorToolbar
          sections={[createSection("test")]}
          ariaLabel="Custom toolbar label"
        />
      );
      expect(
        screen.getByRole("toolbar", { name: "Custom toolbar label" })
      ).toBeInTheDocument();
    });

    it("uses default aria-label when not provided", () => {
      render(<EditorToolbar sections={[createSection("test")]} />);
      expect(
        screen.getByRole("toolbar", { name: "Editor toolbar" })
      ).toBeInTheDocument();
    });

    it("renders with data-testid", () => {
      render(<EditorToolbar sections={[createSection("test")]} />);
      expect(screen.getByTestId("editor-toolbar")).toBeInTheDocument();
    });
  });

  describe("Sections", () => {
    it("renders all sections", () => {
      render(
        <EditorToolbar
          sections={[
            createSection("section-1"),
            createSection("section-2"),
            createSection("section-3"),
          ]}
        />
      );

      // Each section has 2 items, so we should have 6 buttons total
      expect(screen.getAllByTestId("toolbar-button")).toHaveLength(6);
    });

    it("renders ToolbarButton for each item in sections", () => {
      const onClickA = jest.fn();
      const onClickB = jest.fn();

      render(
        <EditorToolbar
          sections={[
            {
              id: "test-section",
              items: [
                {
                  id: "item-a",
                  label: "Item A",
                  tooltip: "Tooltip A",
                  icon: <span>A</span>,
                  onClick: onClickA,
                },
                {
                  id: "item-b",
                  label: "Item B",
                  tooltip: "Tooltip B",
                  icon: <span>B</span>,
                  onClick: onClickB,
                },
              ],
            },
          ]}
        />
      );

      const buttons = screen.getAllByTestId("toolbar-button");
      expect(buttons).toHaveLength(2);
      expect(buttons[0]).toHaveTextContent("A");
      expect(buttons[1]).toHaveTextContent("B");
    });
  });

  describe("Section Titles", () => {
    it("shows section titles when showSectionTitles is true (default)", () => {
      render(
        <EditorToolbar
          sections={[createSection("test", { title: "Test Section Title" })]}
        />
      );

      expect(screen.getByText("Test Section Title")).toBeInTheDocument();
    });

    it("hides section titles when showSectionTitles is false", () => {
      render(
        <EditorToolbar
          sections={[createSection("test", { title: "Test Section Title" })]}
          showSectionTitles={false}
        />
      );

      expect(screen.queryByText("Test Section Title")).not.toBeInTheDocument();
    });

    it("does not render title element when section has no title", () => {
      render(
        <EditorToolbar
          sections={[createSection("test", { title: undefined })]}
        />
      );

      // Should only have the toolbar buttons, no title text
      expect(screen.getByRole("toolbar")).toBeInTheDocument();
    });
  });

  describe("Collapsible Sections", () => {
    it("renders collapsible section with toggle button", () => {
      render(
        <EditorToolbar
          sections={[
            createSection("collapsible-test", {
              title: "Collapsible Section",
              collapsible: true,
            }),
          ]}
        />
      );

      // Should have a button with aria-expanded for the collapsible section
      const toggleButton = screen.getByRole("button", {
        name: "Collapsible Section",
      });
      expect(toggleButton).toBeInTheDocument();
      expect(toggleButton).toHaveAttribute("aria-expanded");
    });

    it("expands collapsible section by default", () => {
      render(
        <EditorToolbar
          sections={[
            createSection("collapsible-test", {
              title: "Collapsible Section",
              collapsible: true,
            }),
          ]}
        />
      );

      const toggleButton = screen.getByRole("button", {
        name: "Collapsible Section",
      });
      expect(toggleButton).toHaveAttribute("aria-expanded", "true");

      // Items should be visible
      expect(screen.getAllByTestId("toolbar-button")).toHaveLength(2);
    });

    it("collapses section when defaultExpanded is false", () => {
      render(
        <EditorToolbar
          sections={[
            createSection("collapsible-test", {
              title: "Collapsible Section",
              collapsible: true,
              defaultExpanded: false,
            }),
          ]}
        />
      );

      const toggleButton = screen.getByRole("button", {
        name: "Collapsible Section",
      });
      expect(toggleButton).toHaveAttribute("aria-expanded", "false");
    });

    it("toggles section expansion on click", async () => {
      const user = userEvent.setup();

      render(
        <EditorToolbar
          sections={[
            createSection("collapsible-test", {
              title: "Collapsible Section",
              collapsible: true,
              defaultExpanded: true,
            }),
          ]}
        />
      );

      const toggleButton = screen.getByRole("button", {
        name: "Collapsible Section",
      });

      // Initially expanded
      expect(toggleButton).toHaveAttribute("aria-expanded", "true");

      // Click to collapse
      await user.click(toggleButton);
      expect(toggleButton).toHaveAttribute("aria-expanded", "false");

      // Click to expand again
      await user.click(toggleButton);
      expect(toggleButton).toHaveAttribute("aria-expanded", "true");
    });

    it("has correct aria-controls attribute", () => {
      render(
        <EditorToolbar
          sections={[
            createSection("my-section", {
              title: "My Section",
              collapsible: true,
            }),
          ]}
        />
      );

      const toggleButton = screen.getByRole("button", { name: "My Section" });
      expect(toggleButton).toHaveAttribute(
        "aria-controls",
        "toolbar-section-my-section"
      );
    });
  });

  describe("Default Expansion (Non-Collapsible)", () => {
    it("keeps non-collapsible sections always expanded", () => {
      render(
        <EditorToolbar
          sections={[
            createSection("non-collapsible", {
              title: "Non-Collapsible Section",
              collapsible: false,
            }),
          ]}
        />
      );

      // Items should always be visible
      expect(screen.getAllByTestId("toolbar-button")).toHaveLength(2);
    });

    it("does not show toggle button for non-collapsible sections", () => {
      render(
        <EditorToolbar
          sections={[
            createSection("non-collapsible", {
              title: "Non-Collapsible Section",
              collapsible: false,
            }),
          ]}
        />
      );

      // The title should be a static text, not a button
      expect(screen.getByText("Non-Collapsible Section")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Non-Collapsible Section" })
      ).not.toBeInTheDocument();
    });
  });

  describe("Custom Content", () => {
    it("renders customContent instead of items", () => {
      render(
        <EditorToolbar
          sections={[
            {
              id: "custom-section",
              title: "Custom Section",
              items: [], // Items should be ignored when customContent is present
              customContent: (
                <div data-testid="custom-content">Custom Content Here</div>
              ),
            },
          ]}
        />
      );

      expect(screen.getByTestId("custom-content")).toBeInTheDocument();
      expect(screen.getByText("Custom Content Here")).toBeInTheDocument();
    });

    it("renders customContent in collapsible section", async () => {
      const user = userEvent.setup();

      render(
        <EditorToolbar
          sections={[
            {
              id: "custom-collapsible",
              title: "Custom Collapsible",
              collapsible: true,
              items: [],
              customContent: (
                <div data-testid="custom-content">Custom Content</div>
              ),
            },
          ]}
        />
      );

      expect(screen.getByTestId("custom-content")).toBeInTheDocument();

      // Toggle collapse
      const toggleButton = screen.getByRole("button", {
        name: "Custom Collapsible",
      });
      await user.click(toggleButton);
      expect(toggleButton).toHaveAttribute("aria-expanded", "false");
    });

    it("shows section title with customContent when not collapsible", () => {
      render(
        <EditorToolbar
          sections={[
            {
              id: "custom-section",
              title: "Section Title",
              collapsible: false,
              items: [],
              customContent: <div data-testid="custom-content">Content</div>,
            },
          ]}
          orientation="vertical"
        />
      );

      expect(screen.getByText("Section Title")).toBeInTheDocument();
      expect(screen.getByTestId("custom-content")).toBeInTheDocument();
    });
  });

  describe("Orientation", () => {
    it("applies vertical orientation classes by default", () => {
      render(<EditorToolbar sections={[createSection("test")]} />);

      const toolbar = screen.getByTestId("editor-toolbar");
      expect(toolbar).toHaveClass("flex-col");
      expect(toolbar).toHaveClass("border-l");
    });

    it("applies horizontal orientation classes", () => {
      render(
        <EditorToolbar
          sections={[createSection("test")]}
          orientation="horizontal"
        />
      );

      const toolbar = screen.getByTestId("editor-toolbar");
      expect(toolbar).toHaveClass("flex-row");
      expect(toolbar).toHaveClass("border-b");
    });

    it("passes orientation to separators", () => {
      render(
        <EditorToolbar
          sections={[createSection("section-1"), createSection("section-2")]}
          orientation="horizontal"
        />
      );

      const separator = screen.getByTestId("toolbar-separator");
      expect(separator).toHaveAttribute("data-orientation", "horizontal");
    });

    it("passes vertical orientation to separators by default", () => {
      render(
        <EditorToolbar
          sections={[createSection("section-1"), createSection("section-2")]}
        />
      );

      const separator = screen.getByTestId("toolbar-separator");
      expect(separator).toHaveAttribute("data-orientation", "vertical");
    });
  });

  describe("Disabled State", () => {
    it("disables all buttons when disabled is true", () => {
      render(
        <EditorToolbar sections={[createSection("test")]} disabled={true} />
      );

      const buttons = screen.getAllByTestId("toolbar-button");
      buttons.forEach((button) => {
        expect(button).toBeDisabled();
      });
    });

    it("does not disable buttons when disabled is false (default)", () => {
      render(<EditorToolbar sections={[createSection("test")]} />);

      const buttons = screen.getAllByTestId("toolbar-button");
      buttons.forEach((button) => {
        expect(button).not.toBeDisabled();
      });
    });

    it("respects individual item disabled state even when toolbar is not disabled", () => {
      render(
        <EditorToolbar
          sections={[
            {
              id: "test",
              items: [
                {
                  id: "enabled",
                  label: "Enabled",
                  tooltip: "Enabled",
                  icon: <span>E</span>,
                  onClick: jest.fn(),
                  disabled: false,
                },
                {
                  id: "disabled",
                  label: "Disabled",
                  tooltip: "Disabled",
                  icon: <span>D</span>,
                  onClick: jest.fn(),
                  disabled: true,
                },
              ],
            },
          ]}
          disabled={false}
        />
      );

      const buttons = screen.getAllByTestId("toolbar-button");
      expect(buttons[0]).not.toBeDisabled();
      expect(buttons[1]).toBeDisabled();
    });
  });

  describe("Separators", () => {
    it("adds separator between sections", () => {
      render(
        <EditorToolbar
          sections={[createSection("section-1"), createSection("section-2")]}
        />
      );

      const separators = screen.getAllByTestId("toolbar-separator");
      expect(separators).toHaveLength(1);
    });

    it("adds multiple separators for multiple sections", () => {
      render(
        <EditorToolbar
          sections={[
            createSection("section-1"),
            createSection("section-2"),
            createSection("section-3"),
            createSection("section-4"),
          ]}
        />
      );

      const separators = screen.getAllByTestId("toolbar-separator");
      expect(separators).toHaveLength(3);
    });

    it("does not add separator after the last section", () => {
      render(
        <EditorToolbar
          sections={[createSection("section-1"), createSection("section-2")]}
        />
      );

      const toolbar = screen.getByTestId("editor-toolbar");
      const children = toolbar.children;
      const lastChild = children[children.length - 1];

      // Last child should not be a separator
      expect(
        within(lastChild as HTMLElement).queryByTestId("toolbar-separator")
      ).not.toBeInTheDocument();
    });

    it("does not render separator for single section", () => {
      render(<EditorToolbar sections={[createSection("only-section")]} />);

      expect(screen.queryByTestId("toolbar-separator")).not.toBeInTheDocument();
    });
  });

  describe("Custom className", () => {
    it("applies custom className to toolbar container", () => {
      render(
        <EditorToolbar
          sections={[createSection("test")]}
          className="custom-toolbar-class"
        />
      );

      const toolbar = screen.getByTestId("editor-toolbar");
      expect(toolbar).toHaveClass("custom-toolbar-class");
    });
  });

  describe("Item Click Handlers", () => {
    it("calls item onClick handler when button is clicked", async () => {
      const user = userEvent.setup();
      const handleClick = jest.fn();

      render(
        <EditorToolbar
          sections={[
            {
              id: "test",
              items: [
                {
                  id: "clickable-item",
                  label: "Click Me",
                  tooltip: "Click this button",
                  icon: <span>Click</span>,
                  onClick: handleClick,
                },
              ],
            },
          ]}
        />
      );

      const button = screen.getByTestId("toolbar-button");
      await user.click(button);

      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("does not call onClick when button is disabled", async () => {
      const user = userEvent.setup();
      const handleClick = jest.fn();

      render(
        <EditorToolbar
          sections={[
            {
              id: "test",
              items: [
                {
                  id: "disabled-item",
                  label: "Disabled",
                  tooltip: "Disabled button",
                  icon: <span>X</span>,
                  onClick: handleClick,
                  disabled: true,
                },
              ],
            },
          ]}
        />
      );

      const button = screen.getByTestId("toolbar-button");
      await user.click(button);

      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe("Accessibility", () => {
    it("has correct role attribute", () => {
      render(<EditorToolbar sections={[createSection("test")]} />);
      expect(screen.getByRole("toolbar")).toBeInTheDocument();
    });

    it("passes ariaLabel to buttons via label property", () => {
      render(
        <EditorToolbar
          sections={[
            {
              id: "test",
              items: [
                {
                  id: "item",
                  label: "Button Label",
                  tooltip: "Button Tooltip",
                  icon: <span>Icon</span>,
                  onClick: jest.fn(),
                },
              ],
            },
          ]}
        />
      );

      const button = screen.getByTestId("toolbar-button");
      expect(button).toHaveAttribute("aria-label", "Button Label");
    });
  });

  describe("Edge Cases", () => {
    it("handles empty sections array", () => {
      render(<EditorToolbar sections={[]} />);
      const toolbar = screen.getByTestId("editor-toolbar");
      expect(toolbar).toBeInTheDocument();
      expect(toolbar.children).toHaveLength(0);
    });

    it("handles section with empty items array", () => {
      render(
        <EditorToolbar
          sections={[
            {
              id: "empty-section",
              title: "Empty Section",
              items: [],
            },
          ]}
        />
      );

      expect(screen.getByText("Empty Section")).toBeInTheDocument();
      expect(screen.queryByTestId("toolbar-button")).not.toBeInTheDocument();
    });

    it("handles mixed collapsible and non-collapsible sections", async () => {
      const user = userEvent.setup();

      render(
        <EditorToolbar
          sections={[
            createSection("collapsible", {
              title: "Collapsible",
              collapsible: true,
            }),
            createSection("non-collapsible", {
              title: "Non-Collapsible",
              collapsible: false,
            }),
          ]}
        />
      );

      // Both sections should have their items visible
      expect(screen.getAllByTestId("toolbar-button")).toHaveLength(4);

      // Collapse the collapsible section
      const toggleButton = screen.getByRole("button", { name: "Collapsible" });
      await user.click(toggleButton);

      // Non-collapsible section items should still be visible
      expect(screen.getByText("Non-Collapsible")).toBeInTheDocument();
    });
  });
});
