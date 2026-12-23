/**
 * A toast's colours. Each kind used to sit on a dark shade of its own colour
 * (green-900, red-900, yellow-900), under the page's text colour. In the
 * light theme that text is near-black, and on those shades it measured about
 * 2.3:1. Every kind now has the one surface the theme defines for both
 * modes, and says what it is with its border and its icon.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { Toast, type ToastVariant } from "../Toast";

const STATUS: Record<ToastVariant, { border: string; icon: string }> = {
  success: { border: "border-status-ok/60", icon: "text-status-ok" },
  error: { border: "border-status-error/60", icon: "text-status-error" },
  warning: { border: "border-status-warn/60", icon: "text-status-warn" },
  info: { border: "border-retro-cyan/50", icon: "text-retro-cyan" },
};

describe.each(Object.keys(STATUS) as ToastVariant[])("a %s toast", (variant) => {
  it("sits on the theme's own surface, and says its kind with its border and icon", () => {
    render(<Toast id="t" message="Saved" variant={variant} onDismiss={jest.fn()} />);
    const toast = screen.getByRole(variant === "error" || variant === "warning" ? "alert" : "status");

    expect(toast).toHaveClass("bg-retro-navy/95", STATUS[variant].border);
    expect(toast.querySelector("span")).toHaveClass(STATUS[variant].icon);
    // Nothing of a shade the light theme has no answer for.
    expect(toast.outerHTML).not.toMatch(/-(green|red|yellow)-\d00/);
    // The message keeps the page's text colour, which each theme sets.
    expect(screen.getByText("Saved")).toHaveClass("text-text-primary");
  });
});

it("brightens its dismiss button to the page's text colour, not to a grey fixed for the dark theme", () => {
  const onDismiss = jest.fn();
  render(<Toast id="t" message="Saved" onDismiss={onDismiss} />);
  const dismiss = screen.getByRole("button", { name: "Dismiss" });

  expect(dismiss).toHaveClass("hover:text-text-primary");
  expect(dismiss).not.toHaveClass("hover:text-gray-200");
  fireEvent.click(dismiss);
});

it("gives its dismiss button a finger-sized target on a touch screen", () => {
  render(<Toast id="t" message="Saved" onDismiss={jest.fn()} />);

  expect(screen.getByRole("button", { name: "Dismiss" })).toHaveClass("touch-target-auto");
});

it("does not dismiss twice when its action is pressed: the press is the action's, not the toast's", () => {
  jest.useFakeTimers();
  const onDismiss = jest.fn();
  const onClick = jest.fn();
  render(<Toast id="t" message="Update ready" duration={null} action={{ label: "Reload", onClick }} onDismiss={onDismiss} />);

  fireEvent.click(screen.getByRole("button", { name: "Reload" }));
  jest.advanceTimersByTime(1000);

  expect(onClick).toHaveBeenCalledTimes(1);
  expect(onDismiss).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});
