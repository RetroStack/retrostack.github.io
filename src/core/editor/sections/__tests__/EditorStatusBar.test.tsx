/**
 * EditorStatusBar Component Tests
 */
import { render, screen } from "@testing-library/react";
import { EditorStatusBar } from "../EditorStatusBar";

describe("EditorStatusBar", () => {
  it("renders status bar", () => {
    render(<EditorStatusBar />);
    expect(screen.getByTestId("editor-status-bar")).toBeInTheDocument();
  });

  it("renders left slot content", () => {
    render(
      <EditorStatusBar leftSlot={<span data-testid="left-slot">Left</span>} />
    );
    expect(screen.getByTestId("left-slot")).toBeInTheDocument();
  });

  it("renders center slot content", () => {
    render(
      <EditorStatusBar centerSlot={<span data-testid="center-slot">Center</span>} />
    );
    expect(screen.getByTestId("center-slot")).toBeInTheDocument();
  });

  it("renders right slot content", () => {
    render(
      <EditorStatusBar rightSlot={<span data-testid="right-slot">Right</span>} />
    );
    expect(screen.getByTestId("right-slot")).toBeInTheDocument();
  });

  it("renders all three slots together", () => {
    render(
      <EditorStatusBar
        leftSlot={<span data-testid="left-slot">Left</span>}
        centerSlot={<span data-testid="center-slot">Center</span>}
        rightSlot={<span data-testid="right-slot">Right</span>}
      />
    );
    expect(screen.getByTestId("left-slot")).toBeInTheDocument();
    expect(screen.getByTestId("center-slot")).toBeInTheDocument();
    expect(screen.getByTestId("right-slot")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    render(<EditorStatusBar className="custom-class" />);
    expect(screen.getByTestId("editor-status-bar")).toHaveClass("custom-class");
  });

  it("renders empty slots gracefully", () => {
    render(<EditorStatusBar />);
    const statusBar = screen.getByTestId("editor-status-bar");
    expect(statusBar.children).toHaveLength(3); // Three slot containers
  });
});
