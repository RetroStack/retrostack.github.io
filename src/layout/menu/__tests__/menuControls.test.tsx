/** @jest-environment jsdom */

/**
 * The header's control cluster: theme, install, report-a-bug, and the mobile
 * menu behind them.
 *
 * The PWA install flow is the untested part that matters. `beforeinstallprompt`
 * fires once, early — before React has mounted — so the root layout captures it
 * in an inline script and stashes it on `window.__pwaInstallPrompt`. The hook
 * has to find it there *and* keep listening, and every branch of "can this be
 * installed" (already standalone, iOS, prompt captured, nothing) decides whether
 * a button appears at all.
 */
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { InstallAppButton } from "@/layout/menu/InstallAppButton";
import { IOSInstallModal } from "@/layout/menu/IOSInstallModal";
import { IssueButton } from "@/layout/menu/IssueButton";
import { MobileMenu } from "@/layout/menu/MobileMenu";
import { RootButtons } from "@/layout/menu/RootButtons";
import { ThemeButton } from "@/layout/menu/ThemeButton";
import { useInstallPrompt, type BeforeInstallPromptEvent } from "@/layout/menu/hooks/useInstallPrompt";
import { NAV_ITEMS } from "@/core/lib/constants";

/**
 * Every real top-level section is live, so this file adds one that is not: the enabled flag is
 * what keeps a half-built section out of the menu, and it has to stay honoured.
 */
jest.mock("@/core/lib/constants", () => {
  const actual = jest.requireActual<typeof import("@/core/lib/constants")>("@/core/lib/constants");
  const unreleased = { label: "Unreleased", href: "/unreleased", enabled: false, children: [{ label: "Unreleased Page", href: "/unreleased/page", description: "Not yet", enabled: false }] };
  return { ...actual, NAV_ITEMS: [...actual.NAV_ITEMS, unreleased] };
});

jest.mock("next/link", () => {
  const Link = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  Link.displayName = "Link";
  return Link;
});

type PromptWindow = Window & { __pwaInstallPrompt?: BeforeInstallPromptEvent };

/** A `beforeinstallprompt` the browser would hand over, with a scripted answer. */
function fakePrompt(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt") as BeforeInstallPromptEvent;
  event.prompt = jest.fn(async () => {});
  Object.defineProperty(event, "userChoice", { value: Promise.resolve({ outcome }) });
  return event;
}

function setUserAgent(value: string) {
  Object.defineProperty(window.navigator, "userAgent", { configurable: true, value });
}

function setStandalone(standalone: boolean) {
  (window.matchMedia as jest.Mock).mockImplementation((query: string) => ({
    matches: standalone && query === "(display-mode: standalone)",
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
}

const REAL_USER_AGENT = window.navigator.userAgent;

beforeEach(() => {
  delete (window as PromptWindow).__pwaInstallPrompt;
  setUserAgent("Mozilla/5.0 (Macintosh) Chrome/130");
  setStandalone(false);
  localStorage.clear();
});

afterAll(() => {
  setUserAgent(REAL_USER_AGENT);
});

describe("useInstallPrompt", () => {
  it("offers nothing on a browser that has not said the app is installable", () => {
    const { result } = renderHook(() => useInstallPrompt());

    expect(result.current.mounted).toBe(true);
    expect(result.current.canInstall).toBe(false);
    expect(result.current.isIOS).toBe(false);
    expect(result.current.isInstalled).toBe(false);
  });

  it("finds the prompt the root layout's inline script captured before React mounted", () => {
    // `beforeinstallprompt` fires once and early; by the time a component
    // mounts it is long gone, which is the whole reason for the stash.
    (window as PromptWindow).__pwaInstallPrompt = fakePrompt();

    const { result } = renderHook(() => useInstallPrompt());

    expect(result.current.canInstall).toBe(true);
  });

  it("also catches a prompt that arrives after mounting, and stashes it for the next mount", () => {
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.canInstall).toBe(false);

    const event = fakePrompt();
    act(() => {
      window.dispatchEvent(event);
    });

    expect(result.current.canInstall).toBe(true);
    expect((window as PromptWindow).__pwaInstallPrompt).toBe(event);
  });

  it("offers installation on iOS, which has no prompt event at all", () => {
    setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari");

    const { result } = renderHook(() => useInstallPrompt());

    expect(result.current.isIOS).toBe(true);
    expect(result.current.canInstall).toBe(true);
  });

  it("offers nothing once the app is already running standalone", () => {
    setUserAgent("Mozilla/5.0 (iPhone) Safari");
    setStandalone(true);
    (window as PromptWindow).__pwaInstallPrompt = fakePrompt();

    const { result } = renderHook(() => useInstallPrompt());

    expect(result.current.isInstalled).toBe(true);
    expect(result.current.canInstall).toBe(false);
  });

  it("reads iOS Safari's own standalone flag, which does not use a media query", () => {
    Object.defineProperty(window.navigator, "standalone", { configurable: true, value: true });

    const { result } = renderHook(() => useInstallPrompt());

    expect(result.current.isInstalled).toBe(true);

    Object.defineProperty(window.navigator, "standalone", { configurable: true, value: undefined });
  });

  it("stops offering installation once the app reports itself installed", () => {
    (window as PromptWindow).__pwaInstallPrompt = fakePrompt();
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.canInstall).toBe(true);

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

    expect(result.current.isInstalled).toBe(true);
    expect(result.current.canInstall).toBe(false);
  });

  it("reports an accepted install, and clears the prompt so it cannot be reused", async () => {
    (window as PromptWindow).__pwaInstallPrompt = fakePrompt("accepted");
    const { result } = renderHook(() => useInstallPrompt());

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.promptInstall();
    });

    expect(accepted).toBe(true);
    // The browser will not honour a second call on the same event.
    expect(result.current.canInstall).toBe(false);
  });

  it("keeps the prompt when the user declines, so they can change their mind", async () => {
    (window as PromptWindow).__pwaInstallPrompt = fakePrompt("dismissed");
    const { result } = renderHook(() => useInstallPrompt());

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.promptInstall();
    });

    expect(accepted).toBe(false);
    expect(result.current.canInstall).toBe(true);
  });

  it("says no rather than throwing when there is nothing to prompt with", async () => {
    const { result } = renderHook(() => useInstallPrompt());

    await expect(result.current.promptInstall()).resolves.toBe(false);
  });

  it("takes its listeners off the window when it unmounts", () => {
    const remove = jest.spyOn(window, "removeEventListener");
    const { unmount } = renderHook(() => useInstallPrompt());

    unmount();

    const removed = remove.mock.calls.map(([type]) => type);
    expect(removed).toContain("beforeinstallprompt");
    expect(removed).toContain("appinstalled");
    remove.mockRestore();
  });
});

describe("InstallAppButton", () => {
  it("stays out of the header when there is nothing to install", () => {
    const { container } = render(<InstallAppButton />);

    expect(container).toBeEmptyDOMElement();
  });

  it("appears once a prompt has been captured, and installs on a click", async () => {
    const prompt = fakePrompt();
    (window as PromptWindow).__pwaInstallPrompt = prompt;
    render(<InstallAppButton />);

    fireEvent.click(screen.getByRole("button", { name: "Install RetroStack app" }));

    await waitFor(() => expect(prompt.prompt).toHaveBeenCalled());
  });

  it("shows the manual instructions on iOS instead, because there is no prompt to fire", () => {
    setUserAgent("Mozilla/5.0 (iPhone) Safari");
    render(<InstallAppButton />);

    fireEvent.click(screen.getByRole("button", { name: "Install RetroStack app" }));

    expect(screen.getByText("Add to Home Screen")).toBeInTheDocument();
  });
});

describe("IOSInstallModal", () => {
  it("gives the three Safari steps in order", () => {
    render(<IOSInstallModal isOpen onClose={jest.fn()} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Share");
    expect(items[1]).toHaveTextContent("Add to Home Screen");
    expect(items[2]).toHaveTextContent("Add");
  });

  it("closes on request", () => {
    const onClose = jest.fn();
    render(<IOSInstallModal isOpen onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: /close/i }));

    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing while closed", () => {
    const { container } = render(<IOSInstallModal isOpen={false} onClose={jest.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe("IssueButton", () => {
  it("opens the project's issue tracker in a new tab, safely", () => {
    render(<IssueButton />);

    const link = screen.getByRole("link", { name: "Report a bug" });
    expect(link).toHaveAttribute("href", "https://github.com/RetroStack/retrostack.github.io/issues");
    expect(link).toHaveAttribute("target", "_blank");
    // Without `noopener` the opened page can reach back through `window.opener`.
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});

describe("ThemeButton", () => {
  it("says which way it will switch, and switches", () => {
    render(<ThemeButton />);

    const button = screen.getByRole("button", { name: /switch to (light|dark) mode/i });
    const before = button.getAttribute("aria-label");
    fireEvent.click(button);

    expect(screen.getByRole("button", { name: /switch to (light|dark) mode/i }).getAttribute("aria-label")).not.toBe(
      before,
    );
  });
});

describe("RootButtons", () => {
  it("is the theme and issue controls, with install only when it applies", () => {
    render(<RootButtons />);

    expect(screen.getByRole("button", { name: /switch to (light|dark) mode/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Report a bug" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Install RetroStack app" })).toBeNull();
  });
});

describe("MobileMenu", () => {
  it("renders nothing while closed", () => {
    const { container } = render(<MobileMenu isOpen={false} onClose={jest.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("is a modal dialog with the site's navigation in it", () => {
    render(<MobileMenu isOpen onClose={jest.fn()} />);

    const dialog = screen.getByRole("dialog", { name: "Navigation menu" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
  });

  it("lists only the enabled navigation entries", () => {
    render(<MobileMenu isOpen onClose={jest.fn()} />);

    const disabled = NAV_ITEMS.filter((item) => !item.enabled);
    expect(disabled.map((item) => item.label)).toEqual(["Unreleased"]);
    for (const item of disabled) {
      // A half-built section; a menu that renders disabled entries leaks it to every visitor.
      expect(screen.queryByText(item.label)).toBeNull();
    }
    for (const item of NAV_ITEMS.filter((entry) => entry.enabled)) {
      expect(screen.getAllByText(item.label).length).toBeGreaterThan(0);
    }
  });

  it("expands one section at a time", () => {
    render(<MobileMenu isOpen onClose={jest.fn()} />);

    const withChildren = NAV_ITEMS.find(
      (item) => item.enabled && item.children?.some((child) => child.enabled),
    )!;
    const toggle = screen.getByRole("button", { name: new RegExp(withChildren.label, "i") });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("hides the enabled children of a collapsed section", () => {
    render(<MobileMenu isOpen onClose={jest.fn()} />);

    const withChildren = NAV_ITEMS.find(
      (item) => item.enabled && item.children?.some((child) => child.enabled),
    )!;
    const child = withChildren.children!.find((entry) => entry.enabled)!;

    expect(screen.queryByRole("link", { name: child.label })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(withChildren.label, "i") }));
    expect(screen.getByRole("link", { name: child.label })).toBeInTheDocument();
  });

  it("closes on the backdrop, on the close button and on Escape", () => {
    const onClose = jest.fn();
    const { container } = render(<MobileMenu isOpen onClose={onClose} />);

    fireEvent.click(container.querySelector('[aria-hidden="true"]')!);
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("locks the page behind it, and gives the scroll back on close", () => {
    const { unmount } = render(<MobileMenu isOpen onClose={jest.fn()} />);
    expect(document.body.style.overflow).toBe("hidden");

    unmount();
    expect(document.body.style.overflow).toBe("");
  });
});
