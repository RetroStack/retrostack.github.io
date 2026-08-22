import { render, screen, fireEvent } from "@testing-library/react";
import RouteError from "../error";

describe("RouteError", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows the failure and retries on request", () => {
    const retry = jest.fn();
    render(<RouteError error={new Error("IndexedDB is not available")} retry={retry} />);

    expect(screen.getByRole("heading", { name: /something went wrong/i })).toBeInTheDocument();
    expect(screen.getByText("IndexedDB is not available")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("logs the error once per error instance", () => {
    const error = new Error("boom");
    const { rerender } = render(<RouteError error={error} retry={jest.fn()} />);
    rerender(<RouteError error={error} retry={jest.fn()} />);

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith("Page failed to render:", error);
  });
});
