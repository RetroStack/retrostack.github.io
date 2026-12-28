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
import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { InstallAppButton } from "@/layout/menu/InstallAppButton";
import { IOSInstallModal } from "@/layout/menu/IOSInstallModal";
import { IssueButton } from "@/layout/menu/IssueButton";
import { MobileMenu } from "@/layout/menu/MobileMenu";
import { RootButtons } from "@/layout/menu/RootButtons";
import { ThemeButton } from "@/layout/menu/ThemeButton";
import { useInstallPrompt, type BeforeInstallPromptEvent } from "@/layout/menu/hooks/useInstallPrompt";
import { NAV_ITEMS } from "@/core/lib/constants";

/** What the router says the path is; null where there is no router, as in most suites. */
let mockPathname: string | null = null;
jest.mock("next/navigation", () => ({ ...jest.requireActual("next/navigation"), usePathname: () => mockPathname }));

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

  /*
   * The browser's prompt can be shown once. After a "no" the hook kept the
   * spent event, here and on the window for the next page: the button stayed,
   * and a second click called prompt() on it, which rejects with nobody
   * listening. The offer comes back when the browser makes a new one.
   */
  describe("after the reader declines", () => {
    async function decline() {
      const spent = fakePrompt("dismissed");
      (window as PromptWindow).__pwaInstallPrompt = spent;
      const hook = renderHook(() => useInstallPrompt());
      let accepted: boolean | undefined;
      await act(async () => {
        accepted = await hook.result.current.promptInstall();
      });
      return { ...hook, spent, accepted };
    }

    it("withdraws the offer, since the prompt it had is spent", async () => {
      const { result, accepted } = await decline();

      expect(accepted).toBe(false);
      expect(result.current.canInstall).toBe(false);
      // Nor is it left for the next page to find.
      expect((window as PromptWindow).__pwaInstallPrompt).toBeNull();
    });

    it("never shows the spent prompt again", async () => {
      const { result, spent } = await decline();

      await act(async () => {
        expect(await result.current.promptInstall()).toBe(false);
      });

      expect(spent.prompt).toHaveBeenCalledTimes(1);
    });

    it("offers again when the browser does", async () => {
      const { result } = await decline();
      const again = fakePrompt("accepted");

      act(() => {
        window.dispatchEvent(again);
      });

      expect(result.current.canInstall).toBe(true);
      await act(async () => {
        expect(await result.current.promptInstall()).toBe(true);
      });
      expect(again.prompt).toHaveBeenCalledTimes(1);
    });
  });

  it("says no, and why in the console, when the browser refuses to show the prompt", async () => {
    const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
    const refused = fakePrompt();
    refused.prompt = jest.fn(async () => {
      throw new DOMException("The prompt() method must be called with a user gesture", "NotAllowedError");
    });
    (window as PromptWindow).__pwaInstallPrompt = refused;
    const { result } = renderHook(() => useInstallPrompt());

    let accepted: boolean | undefined;
    await act(async () => {
      accepted = await result.current.promptInstall();
    });

    expect(accepted).toBe(false);
    expect(result.current.canInstall).toBe(false);
    expect(warned).toHaveBeenCalledWith(expect.stringContaining("install prompt"), expect.any(DOMException));
    warned.mockRestore();
  });

  it("leaves no prompt on the window once the app is installed", () => {
    (window as PromptWindow).__pwaInstallPrompt = fakePrompt();
    renderHook(() => useInstallPrompt());

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

    expect((window as PromptWindow).__pwaInstallPrompt).toBeNull();
  });

  /*
   * An iPad says it is a Macintosh. It has no install prompt either, so it
   * needs the same manual steps as an iPhone, and was offered nothing.
   */
  describe("on an iPad, which calls itself a Mac", () => {
    const setTouchPoints = (value: number) => Object.defineProperty(window.navigator, "maxTouchPoints", { configurable: true, value });
    afterEach(() => setTouchPoints(0));

    it("offers the manual steps, by its touch screen", () => {
      setUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/604.1");
      setTouchPoints(5);

      const { result } = renderHook(() => useInstallPrompt());

      expect(result.current.isIOS).toBe(true);
      expect(result.current.canInstall).toBe(true);
    });

    it("does not take a real Mac for one", () => {
      setUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/604.1");
      setTouchPoints(0);

      const { result } = renderHook(() => useInstallPrompt());

      expect(result.current.isIOS).toBe(false);
      expect(result.current.canInstall).toBe(false);
    });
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
  it("gives the three steps in order, for whichever browser is in use", () => {
    render(<IOSInstallModal isOpen onClose={jest.fn()} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Share");
    // Every browser on iOS can add to the Home Screen now, each from its own Share menu.
    expect(items[0]).not.toHaveTextContent("Safari");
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
  const report = () => new URL(screen.getByRole("link", { name: "Report a bug (opens in a new tab)" }).getAttribute("href")!);

  afterEach(() => {
    mockPathname = null;
    window.history.replaceState(null, "", "/");
  });

  it("opens the project's bug report form in a new tab, safely", () => {
    render(<IssueButton />);

    const link = screen.getByRole("link", { name: "Report a bug (opens in a new tab)" });
    // The bare issue list it used to open left the reporter to find the form.
    expect(`${report().origin}${report().pathname}`).toBe("https://github.com/RetroStack/retrostack.github.io/issues/new");
    expect(report().searchParams.get("template")).toBe("bug-report.yml");
    expect(link).toHaveAttribute("target", "_blank");
    // Without `noopener` the opened page can reach back through `window.opener`.
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("says which tool, page, browser and build the report is about", () => {
    mockPathname = "/tools/logic/devices/";
    render(<IssueButton />);

    expect(report().searchParams.get("tool")).toBe("Device Showcase");
    expect(report().searchParams.get("url")).toBe(`${window.location.origin}/tools/logic/devices/`);
    expect(report().searchParams.get("browser")).toBe(navigator.userAgent);
    expect(report().searchParams.get("build")).toBe("dev");
  });

  it("names the site itself on a page that belongs to no tool", () => {
    mockPathname = "/resources/datasheets/";
    render(<IssueButton />);

    expect(report().searchParams.get("tool")).toBe("Website/Navigation");
  });

  it("keeps a shared document out of the report: no query and no fragment", () => {
    // A share link carries the whole document in its address, and an issue is public.
    window.history.replaceState(null, "", "/tools/character-rom-editor/shared/?d=SECRETDOCUMENT#SECRETFRAGMENT");
    mockPathname = "/tools/character-rom-editor/shared/";
    render(<IssueButton />);

    expect(report().searchParams.get("url")).toBe(`${window.location.origin}/tools/character-rom-editor/shared/`);
    expect(report().href).not.toContain("SECRET");
  });

  it("still opens the form where the page's path is not known", () => {
    // No router above it: the form opens, and names the site.
    render(<IssueButton />);

    expect(report().searchParams.get("template")).toBe("bug-report.yml");
    expect(report().searchParams.get("tool")).toBe("Website/Navigation");
  });
});

describe("ThemeButton", () => {
  /** The system's colour scheme as `matchMedia` reports it, and a way to change it under the page. */
  function system(dark: boolean) {
    const state = { dark };
    const listeners = new Set<() => void>();
    (window.matchMedia as jest.Mock).mockImplementation((query: string) => ({
      get matches() {
        return query === "(prefers-color-scheme: dark)" && state.dark;
      },
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
      dispatchEvent: jest.fn(),
    }));
    return {
      becomes(next: "dark" | "light") {
        state.dark = next === "dark";
        act(() => listeners.forEach((listener) => listener()));
      },
    };
  }
  const applied = () => (document.documentElement.classList.contains("light") ? "light" : "dark");
  const options = () => screen.getAllByRole("menuitemradio").map((option) => [option.textContent, option.getAttribute("aria-checked")]);

  /*
   * The site could follow the system's colour scheme, and keeps doing so as
   * it changes. Nothing offered it: the button switched between light and
   * dark and that was all a visitor could choose.
   */
  it("offers Light, Dark and Match System from its menu, with the one in use checked", () => {
    render(<ThemeButton />);
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Theme options" }));

    expect(screen.getByRole("menu", { name: "Theme" })).toBeInTheDocument();
    // Dark is the site's own, for a visitor who has chosen nothing.
    expect(options()).toEqual([
      ["Light", "false"],
      ["Dark", "true"],
      ["Match System", "false"],
    ]);
  });

  it("matches the system when asked, keeps the choice, and follows the system as it changes", () => {
    const os = system(false);
    render(<ThemeButton />);
    expect(applied()).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: "Theme options" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Match System" }));

    expect(applied()).toBe("light");
    expect(localStorage.getItem("retrostack-theme")).toBe("system");
    // The menu closes on a choice, and says so the next time it is opened.
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();

    os.becomes("dark");

    expect(applied()).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Theme options" }));
    expect(options()).toEqual([
      ["Light", "false"],
      ["Dark", "false"],
      ["Match System", "true"],
    ]);
  });

  it("sets Light and Dark from the menu too", () => {
    render(<ThemeButton />);

    fireEvent.click(screen.getByRole("button", { name: "Theme options" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Light" }));

    expect(applied()).toBe("light");
    expect(localStorage.getItem("retrostack-theme")).toBe("light");
  });

  it("says in its tooltip which mode is in use, the system's included", async () => {
    system(false);
    render(<ThemeButton />);
    const hint = async () => {
      fireEvent.mouseEnter(screen.getByRole("button", { name: /switch to (light|dark) mode/i }));
      return (await screen.findByRole("tooltip")).textContent;
    };
    expect(await hint()).toBe("Dark mode is on. Switch to light mode.");
    fireEvent.mouseLeave(screen.getByRole("button", { name: /switch to (light|dark) mode/i }));
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Theme options" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Match System" }));

    expect(await hint()).toBe("Matching the system, which is light. Switch to dark mode.");
  });

  it("hangs its menu from its right edge, where the header has it at the page's", () => {
    render(<ThemeButton />);
    fireEvent.click(screen.getByRole("button", { name: "Theme options" }));

    expect(screen.getByRole("menu", { name: "Theme" })).toHaveClass("right-0");
  });

  it("closes its menu on Escape, and chooses nothing", () => {
    render(<ThemeButton />);
    fireEvent.click(screen.getByRole("button", { name: "Theme options" }));

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("menu")).toBeNull();
    expect(localStorage.getItem("retrostack-theme")).toBeNull();
  });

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
    expect(screen.getByRole("link", { name: "Report a bug (opens in a new tab)" })).toBeInTheDocument();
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

  // The theme button is at the panel's left edge here: a menu hung from its right, as in the header, would open off the panel.
  it("opens the theme's menu into the panel, from the left of its button", () => {
    render(<MobileMenu isOpen onClose={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Theme options" }));

    expect(screen.getByRole("menu", { name: "Theme" })).toHaveClass("left-0");
    expect(screen.getByRole("menu", { name: "Theme" })).not.toHaveClass("right-0");
  });

  /*
   * A section of the menu opens its pages and does nothing else, so the hub
   * pages themselves (Tools, Systems, Resources) had no link on a phone.
   */
  it("leads to a section's own page from the top of the section", () => {
    const onClose = jest.fn();
    render(<MobileMenu isOpen onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: /^Tools/ }));

    const hub = screen.getByRole("link", { name: "All Tools" });
    expect(hub).toHaveAttribute("href", "/tools");
    // First in the section, before the tools it lists.
    const links = within(screen.getByRole("navigation", { name: "Main navigation" })).getAllByRole("link");
    expect(links.indexOf(hub)).toBeLessThan(links.findIndex((link) => link.textContent === "Files"));

    fireEvent.click(hub);
    expect(onClose).toHaveBeenCalled();
  });

  it("marks the page that is open", () => {
    mockPathname = "/tools/files/";
    render(<MobileMenu isOpen onClose={jest.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /^Tools/ }));

    const marked = within(screen.getByRole("navigation", { name: "Main navigation" }))
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(marked.map((link) => link.textContent)).toEqual(["Files"]);
    mockPathname = null;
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
