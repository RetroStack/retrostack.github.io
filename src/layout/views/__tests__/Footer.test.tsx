/**
 * The footer's way back to the screensaver.
 *
 * The screensaver's window can stop it starting by itself. Only the owner can
 * start it by hand, so for everybody else the window never opens again, and
 * the switch in it with it: the footer is where it is turned on again.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import { resetSettingsSnapshotsForTests } from "@/core/screensaver/lib/settings";
import { Footer } from "../Footer";

const renderFooter = () =>
  render(
    <ToastProvider>
      <Footer />
    </ToastProvider>,
  );

const webdriver = Object.getOwnPropertyDescriptor(navigator, "webdriver");

beforeEach(() => {
  localStorage.clear();
  resetSettingsSnapshotsForTests();
});

afterEach(() => {
  if (webdriver) Object.defineProperty(navigator, "webdriver", webdriver);
  else Reflect.deleteProperty(navigator, "webdriver");
});

describe("the footer, for a visitor who turned the screensaver off", () => {
  it("says nothing of the screensaver to a visitor who never did", () => {
    renderFooter();

    expect(screen.queryByText(/screensaver/i)).toBeNull();
  });

  it("says it is off and turns it on again, and then has no more to say", () => {
    localStorage.setItem(CORE_STORAGE_KEY_SCREENSAVER, JSON.stringify({ enabled: false, muted: true }));
    renderFooter();
    expect(screen.getByText("The screensaver is off.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Turn Screensaver On" }));

    // Only the switch: the mute that was chosen stays chosen.
    expect(JSON.parse(localStorage.getItem(CORE_STORAGE_KEY_SCREENSAVER)!)).toEqual({ enabled: true, muted: true });
    expect(screen.queryByText(/screensaver/i)).toBeNull();
  });

  // An automated browser has it off by default: nobody turned it off, and every page's baseline would show the offer.
  it("makes no such offer where it is off for an automated browser", () => {
    Object.defineProperty(navigator, "webdriver", { value: true, configurable: true });

    renderFooter();

    expect(screen.queryByText(/screensaver/i)).toBeNull();
  });
});
