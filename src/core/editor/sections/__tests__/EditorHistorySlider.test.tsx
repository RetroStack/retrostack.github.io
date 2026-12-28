/**
 * EditorHistorySlider Component Tests
 *
 * Tests for the visual history timeline slider component.
 * Covers rendering, interactions, keyboard navigation, and accessibility.
 */
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorHistorySlider } from "../EditorHistorySlider";
import type { HistoryEntry } from "@/core/editor/lib/types";

// Helper to create mock history entries
function createHistoryEntries(count: number): HistoryEntry<string>[] {
  return Array.from({ length: count }, (_, i) => ({
    state: `state-${i}`,
    label: `Action ${i}`,
    timestamp: Date.now() + i * 1000,
  }));
}

// Mock PointerEvent for JSDOM (which doesn't support it natively)
class MockPointerEvent extends MouseEvent {
  constructor(type: string, props: PointerEventInit = {}) {
    super(type, props);
  }
}

// Helper for pointer events
const firePointerDown = (element: HTMLElement, clientX: number) => {
  fireEvent.pointerDown(element, { clientX });
};

const firePointerMove = (element: HTMLElement, clientX: number) => {
  fireEvent.pointerMove(element, { clientX });
};

describe("EditorHistorySlider", () => {
  const defaultProps = {
    history: createHistoryEntries(5),
    currentIndex: 2,
    onJump: jest.fn(),
  };

  // Store original getBoundingClientRect
  const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;

  beforeEach(() => {
    jest.clearAllMocks();
    // Mock getBoundingClientRect globally before each test that needs it
    Element.prototype.getBoundingClientRect = jest.fn().mockReturnValue({
      left: 0,
      right: 100,
      width: 100,
      top: 0,
      bottom: 24,
      height: 24,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
  });

  afterEach(() => {
    // Restore original getBoundingClientRect after each test
    Element.prototype.getBoundingClientRect = originalGetBoundingClientRect;
  });

  // =========================================================================
  // Empty History
  // =========================================================================

  describe("empty history", () => {
    it("shows 'No history yet' message when history has only one entry", () => {
      render(
        <EditorHistorySlider
          history={createHistoryEntries(1)}
          currentIndex={0}
          onJump={jest.fn()}
        />
      );
      expect(screen.getByText("No history yet")).toBeInTheDocument();
    });

    it("shows 'No history yet' message when history is empty", () => {
      render(
        <EditorHistorySlider
          history={[]}
          currentIndex={0}
          onJump={jest.fn()}
        />
      );
      expect(screen.getByText("No history yet")).toBeInTheDocument();
    });

    it("shows slider when single entry but canRedo is true", () => {
      render(
        <EditorHistorySlider
          history={createHistoryEntries(1)}
          currentIndex={0}
          onJump={jest.fn()}
          canRedo={true}
          totalEntries={3}
        />
      );
      expect(screen.queryByText("No history yet")).not.toBeInTheDocument();
      expect(screen.getByRole("slider")).toBeInTheDocument();
    });
  });

  // =========================================================================
  // Basic Rendering
  // =========================================================================

  describe("rendering", () => {
    it("renders slider with role='slider'", () => {
      render(<EditorHistorySlider {...defaultProps} />);
      expect(screen.getByRole("slider")).toBeInTheDocument();
    });

    it("renders slider with aria-label", () => {
      render(<EditorHistorySlider {...defaultProps} />);
      expect(screen.getByRole("slider")).toHaveAttribute(
        "aria-label",
        "History timeline"
      );
    });

    it("applies custom className", () => {
      const { container } = render(
        <EditorHistorySlider {...defaultProps} className="custom-class" />
      );
      const rootDiv = container.firstChild as HTMLElement;
      expect(rootDiv).toHaveClass("custom-class");
    });
  });

  // =========================================================================
  // Position Counter
  // =========================================================================

  describe("position counter", () => {
    it("shows current/total position in non-compact mode", () => {
      render(<EditorHistorySlider {...defaultProps} currentIndex={2} />);
      expect(screen.getByText("3/5")).toBeInTheDocument();
    });

    it("uses totalEntries for display when provided", () => {
      render(
        <EditorHistorySlider
          {...defaultProps}
          currentIndex={2}
          totalEntries={10}
        />
      );
      expect(screen.getByText("3/10")).toBeInTheDocument();
    });

    it("hides position counter in compact mode", () => {
      render(<EditorHistorySlider {...defaultProps} compact={true} />);
      expect(screen.queryByText("3/5")).not.toBeInTheDocument();
    });
  });

  // =========================================================================
  // Tick Marks
  // =========================================================================

  describe("tick marks", () => {
    it("renders a tick mark for each history entry", () => {
      const history = createHistoryEntries(5);
      render(
        <EditorHistorySlider
          history={history}
          currentIndex={2}
          onJump={jest.fn()}
        />
      );

      // Each tick mark has w-1 h-3 rounded-full classes
      const slider = screen.getByRole("slider");
      const tickMarks = slider.querySelectorAll(".w-1.h-3.rounded-full");
      expect(tickMarks).toHaveLength(5);
    });

    it("highlights the active tick mark with different styling", () => {
      render(<EditorHistorySlider {...defaultProps} />);

      const slider = screen.getByRole("slider");
      const tickMarks = slider.querySelectorAll(".w-1.h-3.rounded-full");

      // The active tick (index 2) should have bg-retro-cyan
      expect(tickMarks[2]).toHaveClass("bg-retro-cyan");
    });
  });

  // =========================================================================
  // Thumb Position
  // =========================================================================

  describe("thumb position", () => {
    it("reflects currentIndex in thumb position", () => {
      const { rerender } = render(
        <EditorHistorySlider {...defaultProps} currentIndex={0} />
      );

      const slider = screen.getByRole("slider");
      // The thumb is the element with w-4 h-4 rounded-full
      const thumb = slider.querySelector(".w-4.h-4.rounded-full");
      expect(thumb).toBeInTheDocument();

      // At index 0 of 5, position should be 0%
      expect(thumb).toHaveStyle({ left: "0%" });

      // Rerender at index 4 (last), position should be 100%
      rerender(<EditorHistorySlider {...defaultProps} currentIndex={4} />);
      const updatedThumb = screen.getByRole("slider").querySelector(".w-4.h-4.rounded-full");
      expect(updatedThumb).toHaveStyle({ left: "100%" });
    });

    it("positions thumb at 50% when only one entry", () => {
      render(
        <EditorHistorySlider
          history={createHistoryEntries(1)}
          currentIndex={0}
          onJump={jest.fn()}
          canRedo={true}
          totalEntries={1}
        />
      );

      const slider = screen.getByRole("slider");
      const thumb = slider.querySelector(".w-4.h-4.rounded-full");
      expect(thumb).toHaveStyle({ left: "50%" });
    });
  });

  // =========================================================================
  // Click Navigation
  // =========================================================================

  describe("click navigation", () => {
    it("calls onJump when clicking on the slider", () => {
      const onJump = jest.fn();
      render(<EditorHistorySlider {...defaultProps} onJump={onJump} />);

      const slider = screen.getByRole("slider");

      // Click on the slider
      firePointerDown(slider, 50);

      expect(onJump).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Drag Interaction
  // =========================================================================

  describe("drag interaction", () => {
    it("starts dragging on pointer down", () => {
      const onJump = jest.fn();
      render(<EditorHistorySlider {...defaultProps} onJump={onJump} />);

      const slider = screen.getByRole("slider");

      firePointerDown(slider, 25);

      expect(onJump).toHaveBeenCalled();
    });

    it("updates position during drag via window events", () => {
      const onJump = jest.fn();
      render(<EditorHistorySlider {...defaultProps} onJump={onJump} />);

      const slider = screen.getByRole("slider");

      // Start drag
      firePointerDown(slider, 25);
      expect(onJump).toHaveBeenCalledTimes(1);

      // Move during drag (via window event)
      fireEvent(window, new MockPointerEvent("pointermove", { clientX: 75 }));

      // Should call onJump with new position
      expect(onJump).toHaveBeenCalledTimes(2);
    });

    it("stops dragging on pointer up", () => {
      const onJump = jest.fn();
      render(<EditorHistorySlider {...defaultProps} onJump={onJump} />);

      const slider = screen.getByRole("slider");

      // Start drag
      firePointerDown(slider, 25);
      expect(onJump).toHaveBeenCalledTimes(1);

      // End drag
      fireEvent(window, new MockPointerEvent("pointerup", {}));

      // Move after drag ended should not call onJump
      onJump.mockClear();
      fireEvent(window, new MockPointerEvent("pointermove", { clientX: 75 }));
      expect(onJump).not.toHaveBeenCalled();
    });

    it("applies dragging styles to thumb during drag", () => {
      render(<EditorHistorySlider {...defaultProps} />);

      const slider = screen.getByRole("slider");
      const thumb = slider.querySelector(".w-4.h-4.rounded-full");

      // Before drag - should have default styles
      expect(thumb).toHaveClass("border-retro-cyan");

      // Start drag
      firePointerDown(slider, 50);

      // During drag - should have active styles
      const activethumb = slider.querySelector(".w-4.h-4.rounded-full");
      expect(activethumb).toHaveClass("bg-retro-cyan");
      expect(activethumb).toHaveClass("scale-110");
    });
  });

  // =========================================================================
  // Keyboard Navigation
  // =========================================================================

  describe("keyboard navigation", () => {
    it("navigates left with ArrowLeft key", async () => {
      const onJump = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} currentIndex={2} onJump={onJump} />
      );

      const slider = screen.getByRole("slider");
      slider.focus();

      await userEvent.keyboard("{ArrowLeft}");

      expect(onJump).toHaveBeenCalledWith(1);
    });

    it("navigates right with ArrowRight key", async () => {
      const onJump = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} currentIndex={2} onJump={onJump} />
      );

      const slider = screen.getByRole("slider");
      slider.focus();

      await userEvent.keyboard("{ArrowRight}");

      expect(onJump).toHaveBeenCalledWith(3);
    });

    it("navigates to first entry with Home key", async () => {
      const onJump = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} currentIndex={3} onJump={onJump} />
      );

      const slider = screen.getByRole("slider");
      slider.focus();

      await userEvent.keyboard("{Home}");

      expect(onJump).toHaveBeenCalledWith(0);
    });

    it("navigates to last entry with End key", async () => {
      const onJump = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} currentIndex={1} onJump={onJump} />
      );

      const slider = screen.getByRole("slider");
      slider.focus();

      await userEvent.keyboard("{End}");

      expect(onJump).toHaveBeenCalledWith(4); // maxIndex for 5 entries
    });

    it("does not navigate left when at first entry", async () => {
      const onJump = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} currentIndex={0} onJump={onJump} />
      );

      const slider = screen.getByRole("slider");
      slider.focus();

      await userEvent.keyboard("{ArrowLeft}");

      expect(onJump).not.toHaveBeenCalled();
    });

    it("does not navigate right when at last entry", async () => {
      const onJump = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} currentIndex={4} onJump={onJump} />
      );

      const slider = screen.getByRole("slider");
      slider.focus();

      await userEvent.keyboard("{ArrowRight}");

      expect(onJump).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Tooltip on Hover
  // =========================================================================

  describe("tooltip on hover", () => {
    it("shows tooltip element on hover", () => {
      const history: HistoryEntry<string>[] = [
        { state: "state-0", label: "First Action", timestamp: Date.now() },
        { state: "state-1", label: "Second Action", timestamp: Date.now() + 1000 },
        { state: "state-2", label: "Third Action", timestamp: Date.now() + 2000 },
        { state: "state-3", label: "Fourth Action", timestamp: Date.now() + 3000 },
        { state: "state-4", label: "Fifth Action", timestamp: Date.now() + 4000 },
      ];
      render(
        <EditorHistorySlider
          history={history}
          currentIndex={0}
          onJump={jest.fn()}
        />
      );

      const slider = screen.getByRole("slider");

      // Move pointer to middle to trigger hover on a different entry than current
      firePointerMove(slider, 50);

      // Check for tooltip element with the pointer-events-none class
      const tooltip = slider.querySelector(".pointer-events-none");
      expect(tooltip).toBeInTheDocument();
    });

    it("hides tooltip when pointer leaves", () => {
      const history: HistoryEntry<string>[] = [
        { state: "state-0", label: "Alpha", timestamp: Date.now() },
        { state: "state-1", label: "Beta", timestamp: Date.now() + 1000 },
        { state: "state-2", label: "Gamma", timestamp: Date.now() + 2000 },
      ];
      render(
        <EditorHistorySlider
          history={history}
          currentIndex={0}
          onJump={jest.fn()}
        />
      );

      const slider = screen.getByRole("slider");

      // Show tooltip by hovering
      firePointerMove(slider, 50);

      // Tooltip should exist
      let tooltip = slider.querySelector(".pointer-events-none");
      expect(tooltip).toBeInTheDocument();

      // Hide tooltip
      fireEvent.pointerLeave(slider);

      // Tooltip should be gone
      tooltip = slider.querySelector(".pointer-events-none");
      expect(tooltip).not.toBeInTheDocument();
    });

    it("hides tooltip during drag", () => {
      const history: HistoryEntry<string>[] = [
        { state: "state-0", label: "Start", timestamp: Date.now() },
        { state: "state-1", label: "Middle", timestamp: Date.now() + 1000 },
        { state: "state-2", label: "End", timestamp: Date.now() + 2000 },
      ];
      render(
        <EditorHistorySlider
          history={history}
          currentIndex={0}
          onJump={jest.fn()}
        />
      );

      const slider = screen.getByRole("slider");

      // Show tooltip via hover at middle
      firePointerMove(slider, 50);

      // Tooltip should exist before drag
      let tooltip = slider.querySelector(".pointer-events-none");
      expect(tooltip).toBeInTheDocument();

      // Start dragging - tooltip should hide
      firePointerDown(slider, 50);

      // The tooltip should not be visible during drag
      tooltip = slider.querySelector(".pointer-events-none");
      expect(tooltip).not.toBeInTheDocument();
    });
  });

  // =========================================================================
  // Clear Button
  // =========================================================================

  describe("clear button", () => {
    it("shows clear button when onClear is provided", () => {
      const onClear = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} onClear={onClear} />
      );

      expect(screen.getByRole("button", { name: /clear history/i })).toBeInTheDocument();
    });

    it("does not show clear button when onClear is not provided", () => {
      render(<EditorHistorySlider {...defaultProps} />);

      expect(screen.queryByRole("button", { name: /clear history/i })).not.toBeInTheDocument();
    });

    it("calls onClear when clear button is clicked", async () => {
      const onClear = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} onClear={onClear} />
      );

      await userEvent.click(screen.getByRole("button", { name: /clear history/i }));

      expect(onClear).toHaveBeenCalledTimes(1);
    });

    it("hides clear button in compact mode", () => {
      const onClear = jest.fn();
      render(
        <EditorHistorySlider {...defaultProps} onClear={onClear} compact={true} />
      );

      expect(screen.queryByRole("button", { name: /clear history/i })).not.toBeInTheDocument();
    });

    it("hides clear button when history has only one entry", () => {
      const onClear = jest.fn();
      render(
        <EditorHistorySlider
          history={createHistoryEntries(1)}
          currentIndex={0}
          onJump={jest.fn()}
          onClear={onClear}
          canRedo={true}
          totalEntries={1}
        />
      );

      expect(screen.queryByRole("button", { name: /clear history/i })).not.toBeInTheDocument();
    });
  });

  // =========================================================================
  // ARIA Attributes
  // =========================================================================

  describe("aria attributes", () => {
    it("has aria-valuemin set to 0", () => {
      render(<EditorHistorySlider {...defaultProps} />);
      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuemin", "0");
    });

    it("has aria-valuemax set to maxIndex", () => {
      render(<EditorHistorySlider {...defaultProps} />);
      // 5 entries means maxIndex is 4
      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuemax", "4");
    });

    // "History timeline, 2" for the third of five, and never what the step was. On a phone the counter and the label are not drawn at all.
    it("says which step of how many it is on, and what that step was", () => {
      const { rerender } = render(<EditorHistorySlider {...defaultProps} currentIndex={2} />);
      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", "3 of 5: Action 2");

      rerender(<EditorHistorySlider {...defaultProps} currentIndex={0} compact />);
      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", "1 of 5: Action 0");
    });

    it("has aria-valuenow reflecting currentIndex", () => {
      render(<EditorHistorySlider {...defaultProps} currentIndex={2} />);
      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "2");
    });

    it("updates aria-valuenow when currentIndex changes", () => {
      const { rerender } = render(
        <EditorHistorySlider {...defaultProps} currentIndex={1} />
      );

      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "1");

      rerender(<EditorHistorySlider {...defaultProps} currentIndex={3} />);

      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "3");
    });

    it("has aria-label for accessibility", () => {
      render(<EditorHistorySlider {...defaultProps} />);
      expect(screen.getByRole("slider")).toHaveAttribute(
        "aria-label",
        "History timeline"
      );
    });

    it("uses totalEntries for aria-valuemax when provided", () => {
      render(
        <EditorHistorySlider {...defaultProps} totalEntries={10} />
      );
      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuemax", "9");
    });
  });

  // =========================================================================
  // Compact Mode
  // =========================================================================

  describe("compact mode", () => {
    it("hides position counter in compact mode", () => {
      render(<EditorHistorySlider {...defaultProps} compact={true} />);
      expect(screen.queryByText("3/5")).not.toBeInTheDocument();
    });

    it("hides current label in compact mode", () => {
      render(<EditorHistorySlider {...defaultProps} compact={true} />);
      // The current operation label should be hidden
      expect(screen.queryByText("Action 2")).not.toBeInTheDocument();
    });

    it("hides clear button in compact mode", () => {
      render(
        <EditorHistorySlider
          {...defaultProps}
          compact={true}
          onClear={jest.fn()}
        />
      );
      expect(screen.queryByRole("button", { name: /clear history/i })).not.toBeInTheDocument();
    });

    it("still renders slider in compact mode", () => {
      render(<EditorHistorySlider {...defaultProps} compact={true} />);
      expect(screen.getByRole("slider")).toBeInTheDocument();
    });
  });

  // =========================================================================
  // Current Label Display
  // =========================================================================

  describe("current label display", () => {
    it("shows current entry label in non-compact mode", () => {
      render(<EditorHistorySlider {...defaultProps} currentIndex={2} />);
      // The label should be visible (not as tooltip, but as static text)
      expect(screen.getByText("Action 2")).toBeInTheDocument();
    });

    it("shows fallback label when entry has no label", () => {
      const historyWithoutLabels: HistoryEntry<string>[] = [
        { state: "state-0", timestamp: Date.now() },
        { state: "state-1", timestamp: Date.now() + 1000 },
      ];

      render(
        <EditorHistorySlider
          history={historyWithoutLabels}
          currentIndex={1}
          onJump={jest.fn()}
        />
      );

      // The fallback label should be "State X"
      expect(screen.getByText("State 1")).toBeInTheDocument();
    });
  });

  // =========================================================================
  // Future Entries (Redo)
  // =========================================================================

  describe("future entries", () => {
    it("styles future entries differently", () => {
      render(
        <EditorHistorySlider
          {...defaultProps}
          currentIndex={1}
        />
      );

      const slider = screen.getByRole("slider");
      const tickMarks = slider.querySelectorAll(".w-1.h-3.rounded-full");

      // Entry at index 2, 3, 4 should be future (currentIndex is 1)
      expect(tickMarks[2]).toHaveClass("bg-retro-pink/40");
      expect(tickMarks[3]).toHaveClass("bg-retro-pink/40");
      expect(tickMarks[4]).toHaveClass("bg-retro-pink/40");
    });

    it("styles past entries with cyan", () => {
      render(
        <EditorHistorySlider
          {...defaultProps}
          currentIndex={3}
        />
      );

      const slider = screen.getByRole("slider");
      const tickMarks = slider.querySelectorAll(".w-1.h-3.rounded-full");

      // Entries at index 0, 1, 2 should be past (currentIndex is 3)
      expect(tickMarks[0]).toHaveClass("bg-retro-cyan/40");
      expect(tickMarks[1]).toHaveClass("bg-retro-cyan/40");
      expect(tickMarks[2]).toHaveClass("bg-retro-cyan/40");
    });
  });

  // =========================================================================
  // Edge Cases
  // =========================================================================

  describe("edge cases", () => {
    it("handles single entry history gracefully", () => {
      render(
        <EditorHistorySlider
          history={createHistoryEntries(1)}
          currentIndex={0}
          onJump={jest.fn()}
          canRedo={true}
          totalEntries={3}
        />
      );

      expect(screen.getByRole("slider")).toBeInTheDocument();
      expect(screen.getByText("1/3")).toBeInTheDocument();
    });

    it("handles currentIndex at boundaries", () => {
      const onJump = jest.fn();
      const { rerender } = render(
        <EditorHistorySlider
          {...defaultProps}
          currentIndex={0}
          onJump={onJump}
        />
      );

      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "0");

      rerender(
        <EditorHistorySlider
          {...defaultProps}
          currentIndex={4}
          onJump={onJump}
        />
      );

      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "4");
    });

    it("handles pointer cancel event during drag", () => {
      const onJump = jest.fn();
      render(<EditorHistorySlider {...defaultProps} onJump={onJump} />);

      const slider = screen.getByRole("slider");

      // Start drag
      firePointerDown(slider, 25);
      expect(onJump).toHaveBeenCalledTimes(1);

      // Cancel drag
      fireEvent(window, new MockPointerEvent("pointercancel", {}));

      // Move after cancel should not call onJump
      onJump.mockClear();
      fireEvent(window, new MockPointerEvent("pointermove", { clientX: 75 }));
      expect(onJump).not.toHaveBeenCalled();
    });

    it("is focusable via tabIndex", () => {
      render(<EditorHistorySlider {...defaultProps} />);
      const slider = screen.getByRole("slider");
      expect(slider).toHaveAttribute("tabIndex", "0");
    });

    it("handles history with identical labels", () => {
      const historyWithSameLabels: HistoryEntry<string>[] = [
        { state: "state-0", label: "Edit", timestamp: Date.now() },
        { state: "state-1", label: "Edit", timestamp: Date.now() + 1000 },
        { state: "state-2", label: "Edit", timestamp: Date.now() + 2000 },
      ];

      render(
        <EditorHistorySlider
          history={historyWithSameLabels}
          currentIndex={1}
          onJump={jest.fn()}
        />
      );

      // Should still render correctly
      expect(screen.getByRole("slider")).toBeInTheDocument();
      expect(screen.getByText("2/3")).toBeInTheDocument();
    });
  });
});
