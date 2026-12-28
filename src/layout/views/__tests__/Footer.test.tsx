/**
 * The footer's way back to the screensaver.
 *
 * The screensaver's window can stop it starting by itself. Only the owner can
 * start it by hand, so for everybody else the window never opens again, and
 * the switch in it with it: the footer is where it is turned on again.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { CORE_STORAGE_KEY_SCREENSAVER } from "@/core/lib/storage/keys";
import { resetSettingsSnapshotsForTests } from "@/core/screensaver/lib/settings";
import { Footer } from "../Footer";
import { BUILD_ID } from "@/core/lib/support/issueUrl";

/** What the router says the path is; null where there is no router. */
let mockPathname: string | null = null;
jest.mock("next/navigation", () => ({ ...jest.requireActual("next/navigation"), usePathname: () => mockPathname }));
afterEach(() => {
  mockPathname = null;
});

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

/*
 * The footer's column headings named the hubs and led nowhere, and none of
 * its links said which page was open.
 */
describe("the footer's navigation", () => {
  it("links each column's heading to the hub it names", () => {
    renderFooter();

    for (const [label, href] of [["Systems", "/systems"], ["Tools", "/tools"], ["Resources", "/resources"]] as const) {
      expect(within(screen.getByRole("heading", { level: 3, name: label })).getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
  });

  it("marks the page that is open, a hub or a page under one", () => {
    mockPathname = "/tools/";
    const { unmount } = renderFooter();
    expect(screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.textContent)).toEqual(["Tools"]);
    unmount();

    mockPathname = "/tools/files/";
    renderFooter();
    expect(screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.textContent)).toEqual(["Files"]);
  });
});

// The © that turns owner mode on and off changed color and said nothing.
describe("the owner mode toggle", () => {
  it("says whether owner mode is on", () => {
    renderFooter();
    const toggle = screen.getByRole("button", { name: "Toggle owner mode" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Toggle owner mode" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Toggle owner mode" }));
    expect(screen.getByRole("button", { name: "Toggle owner mode" })).toHaveAttribute("aria-pressed", "false");
  });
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

/*
 * Nothing on the site said which build is running, how its storage stands
 * in this browser, or why the assistant is missing from one without WebGPU.
 */
describe("About This Browser", () => {
  it("opens from the footer and lists the build, the browser and what a missing thing costs", async () => {
    renderFooter();
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "About This Browser" }));

    const dialog = await screen.findByRole("dialog", { name: "About This Browser" });
    const valueOf = (label: string) => within(dialog).getByText(label, { selector: "dt" }).nextElementSibling;
    expect(await within(dialog).findByText("Build", { selector: "dt" })).toBeInTheDocument();
    expect(valueOf("Build")).toHaveTextContent(BUILD_ID);
    expect(valueOf("Browser")).toHaveTextContent(navigator.userAgent);
    expect(valueOf("WebGPU")).toHaveTextContent("no");
    // jsdom has no WebGPU: the dialog says what that costs.
    expect(within(dialog).getByText("The on-device assistant needs WebGPU, which this browser does not have, so it is not offered here.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Copy Details" })).toBeInTheDocument();
  });

  it("closes again, and reads the browser afresh the next time it is opened", async () => {
    renderFooter();
    fireEvent.click(screen.getByRole("button", { name: "About This Browser" }));
    const dialog = await screen.findByRole("dialog", { name: "About This Browser" });
    await within(dialog).findByText("Build", { selector: "dt" });

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    Object.defineProperty(navigator, "gpu", { value: {}, configurable: true });
    try {
      fireEvent.click(screen.getByRole("button", { name: "About This Browser" }));
      const again = await screen.findByRole("dialog", { name: "About This Browser" });
      expect((await within(again).findByText("WebGPU", { selector: "dt" })).nextElementSibling).toHaveTextContent("yes");
    } finally {
      Reflect.deleteProperty(navigator, "gpu");
    }
  });
});
