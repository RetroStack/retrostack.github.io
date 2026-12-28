import { render, screen, act } from "@testing-library/react";
import { ErrorBoundary } from "../ErrorBoundary";

// Component that throws an error
function ThrowError({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error("Test error message");
  }
  return <div>Child content</div>;
}

// Suppress console.error for these tests since we're testing error handling
const originalConsoleError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});
afterAll(() => {
  console.error = originalConsoleError;
});

describe("ErrorBoundary", () => {
  it("renders children when no error", () => {
    render(
      <ErrorBoundary>
        <div>Test content</div>
      </ErrorBoundary>
    );

    expect(screen.getByText("Test content")).toBeInTheDocument();
  });

  it("renders fallback UI when child throws", () => {
    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    // Should show default error message
    expect(screen.getByText("Something Went Wrong")).toBeInTheDocument();
    expect(screen.getByText(/An unexpected error occurred/)).toBeInTheDocument();
  });

  it("displays custom title and message", () => {
    render(
      <ErrorBoundary title="Custom Title" message="Custom error message">
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText("Custom Title")).toBeInTheDocument();
    expect(screen.getByText("Custom error message")).toBeInTheDocument();
  });

  it("builds its title and message from what it is around", () => {
    render(
      <ErrorBoundary subject="the character editor" hint="Your work may have been auto-saved.">
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole("heading", { name: "Character Editor Error" })).toBeInTheDocument();
    expect(screen.getByText("The character editor encountered an error. Your work may have been auto-saved.")).toBeInTheDocument();
  });

  it("asks to try again where a subject comes with nothing better to say", () => {
    render(
      <ErrorBoundary subject="Chiptune Studio">
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText("Chiptune Studio encountered an error. Please try again.")).toBeInTheDocument();
  });

  it("renders static custom fallback", () => {
    render(
      <ErrorBoundary fallback={<div>Custom fallback</div>}>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText("Custom fallback")).toBeInTheDocument();
  });

  it("renders render prop fallback with error and reset", () => {
    const fallbackRender = jest.fn((error: Error, reset: () => void) => (
      <div>
        <span>Error: {error.message}</span>
        <button onClick={reset}>Reset</button>
      </div>
    ));

    render(
      <ErrorBoundary fallback={fallbackRender}>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText("Error: Test error message")).toBeInTheDocument();
    expect(fallbackRender).toHaveBeenCalled();
  });

  it("calls onError when error is caught", () => {
    const onError = jest.fn();

    render(
      <ErrorBoundary onError={onError}>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Test error message" }),
      expect.objectContaining({ componentStack: expect.any(String) })
    );
  });

  it("reset function from render prop clears error state", () => {
    let resetFn: (() => void) | null = null;

    const { rerender } = render(
      <ErrorBoundary
        fallback={(error, reset) => {
          resetFn = reset;
          return <div>Error occurred: {error.message}</div>;
        }}
      >
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    // Should show custom error UI
    expect(screen.getByText("Error occurred: Test error message")).toBeInTheDocument();
    expect(resetFn).not.toBeNull();

    // Rerender with non-throwing child BEFORE calling reset
    rerender(
      <ErrorBoundary
        fallback={(error, reset) => {
          resetFn = reset;
          return <div>Error occurred: {error.message}</div>;
        }}
      >
        <ThrowError shouldThrow={false} />
      </ErrorBoundary>
    );

    // Call reset function wrapped in act to trigger re-render
    act(() => {
      resetFn!();
    });

    // Should now show children since we rerendered with shouldThrow=false before reset
    expect(screen.getByText("Child content")).toBeInTheDocument();
  });

  it("shows Try Again and Reload Page buttons in default fallback", () => {
    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole("button", { name: /Try Again/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Reload Page/i })).toBeInTheDocument();
  });

  // The header is drawn by the page that failed, so the fallback is all the navigation there is.
  it("offers Home, Tools and a bug report in its default fallback", () => {
    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Tools" })).toHaveAttribute("href", "/tools/");
    expect(screen.getByRole("link", { name: "Report a Bug (opens in a new tab)" })).toHaveAttribute("href", expect.stringContaining("template=bug-report.yml"));
  });

  it("says an update arrived when the failure is a part of the site a deploy removed", () => {
    function Gone(): never {
      throw Object.assign(new Error("Loading chunk 7 failed."), { name: "ChunkLoadError" });
    }
    render(
      <ErrorBoundary title="Library Error" message="The character library encountered an error.">
        <Gone />
      </ErrorBoundary>
    );

    expect(screen.getByRole("heading", { name: "RetroStack Was Updated" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try Again" })).toBeNull();
  });

  it("logs error to console", () => {
    render(
      <ErrorBoundary>
        <ThrowError shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(console.error).toHaveBeenCalledWith(
      "ErrorBoundary caught an error:",
      expect.any(Error),
      expect.any(Object)
    );
  });

  it("has correct displayName", () => {
    expect(ErrorBoundary.displayName).toBe("ErrorBoundary");
  });
});
