/*
 * A shortcut hint on a page that is rendered at build time. The server cannot
 * know the visitor has a Mac, so a hint that asks the platform as it renders
 * comes out "Ctrl+B" in the built page and "Cmd+B" in the browser, and React
 * keeps the built page's attribute: the Mac never sees its own key.
 */
import { act, render } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { formatShortcutHint, useIsMac } from "../useKeyboardShortcuts";

function setPlatform(platform: string | undefined) {
  if (platform === undefined) Reflect.deleteProperty(window.navigator, "platform");
  else Object.defineProperty(window.navigator, "platform", { value: platform, configurable: true });
}

function Hint() {
  const hint = formatShortcutHint("Ctrl+B", useIsMac());
  return <span title={`Assemble (${hint})`}>{hint}</span>;
}

afterEach(() => {
  setPlatform(undefined);
  document.body.innerHTML = "";
});

describe("formatShortcutHint, told the platform", () => {
  it("uses what it is told and does not ask the browser", () => {
    setPlatform("MacIntel");
    expect(formatShortcutHint("Ctrl+Alt+B", false)).toBe("Ctrl+Alt+B");
    setPlatform("Win32");
    expect(formatShortcutHint("Ctrl+Alt+B", true)).toBe("Cmd+Option+B");
  });

  it("still asks the browser when it is not told", () => {
    setPlatform("MacIntel");
    expect(formatShortcutHint("Ctrl+S")).toBe("Cmd+S");
  });
});

describe("useIsMac", () => {
  it("is no on the server, whatever machine builds the site", () => {
    setPlatform("MacIntel");
    expect(renderToString(<Hint />)).toContain('title="Assemble (Ctrl+B)"');
  });

  it("is what the machine is, in a page rendered in the browser", () => {
    setPlatform("MacIntel");
    expect(render(<Hint />).container).toHaveTextContent("Cmd+B");
  });

  it("brings a built page to life on a Mac without a hydration error, then shows the Mac's key", async () => {
    setPlatform("MacIntel");
    const container = document.createElement("div");
    container.innerHTML = renderToString(<Hint />);
    document.body.appendChild(container);
    expect(container.textContent).toBe("Ctrl+B");

    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const recovered: unknown[] = [];
    await act(async () => {
      hydrateRoot(container, <Hint />, { onRecoverableError: (problem) => recovered.push(problem) });
    });

    expect(recovered).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    expect(container.textContent).toBe("Cmd+B");
    expect(container.querySelector("span")).toHaveAttribute("title", "Assemble (Cmd+B)");
    error.mockRestore();
  });

  it("leaves a built page as it is on anything else", async () => {
    setPlatform("Win32");
    const container = document.createElement("div");
    container.innerHTML = renderToString(<Hint />);
    document.body.appendChild(container);
    await act(async () => {
      hydrateRoot(container, <Hint />);
    });

    expect(container.textContent).toBe("Ctrl+B");
  });
});
