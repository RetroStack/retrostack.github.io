/*
 * The page for a failure of the root layout itself. Nothing of the site is
 * there to lean on, so it had a retry and no more: no reload, no way home,
 * nowhere to report it, and "Try again" for code a deploy had removed.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { LoggedFailure } from "@/core/components/LoggedFailure";
import GlobalError from "../global-error";

const page = (error: Error) => {
  const document_ = new DOMParser().parseFromString(renderToString(<GlobalError error={error} retry={() => {}} />), "text/html");
  const named = (selector: string, name: string) => [...document_.querySelectorAll(selector)].find((element) => element.textContent?.trim() === name);
  return { document: document_, button: (name: string) => named("button", name), link: (name: string) => named("a", name) };
};

describe("GlobalError", () => {
  it("offers a retry, a reload, the way home and a bug report", () => {
    const { button, link, document } = page(new Error("layout failed"));

    expect(document.querySelector("h1")?.textContent).toBe("RetroStack Could Not Start");
    expect(button("Try Again")).toBeDefined();
    expect(button("Reload Page")).toBeDefined();
    expect(link("Home")?.getAttribute("href")).toBe("/");
    expect(link("Report a Bug")?.getAttribute("href")).toContain("template=bug-report.yml");
    expect(document.body.textContent).toContain("layout failed");
  });

  it("says an update arrived, and offers only the reload, when code a deploy removed was asked for", () => {
    const { button, document } = page(Object.assign(new Error("Loading chunk 1 failed."), { name: "ChunkLoadError" }));

    expect(document.querySelector("h1")?.textContent).toBe("RetroStack Was Updated");
    expect(button("Reload Page")).toBeDefined();
    expect(button("Try Again")).toBeUndefined();
  });
});

/*
 * The fallback for a page logs what failed; this one, for the layout above
 * every page, logged nothing. Neither gave Next's digest, which is all that
 * ties a report to an error the server forwarded.
 */
describe("what a failure leaves in the console", () => {
  let logged: jest.SpyInstance;
  beforeEach(() => {
    logged = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => logged.mockRestore());

  /** The calls that are the app's own lines, apart from anything React says of rendering a document in a test. */
  const ownLines = () => logged.mock.calls.filter(([line]) => typeof line === "string" && line.startsWith("[app] "));

  it("logs a root layout that failed, with the error itself", () => {
    const error = new Error("layout failed");

    const { unmount } = render(<LoggedFailure error={error} what="RetroStack failed to start" />);

    expect(ownLines()).toEqual([["[app] RetroStack failed to start:", error]]);
    unmount();
  });

  it("gives the digest where the error carries one", () => {
    const error = Object.assign(new Error("layout failed"), { digest: "3141592653" });

    const { unmount } = render(<LoggedFailure error={error} what="a page failed to render" />);

    expect(ownLines()).toEqual([["[app] a page failed to render:", error, "digest 3141592653"]]);
    unmount();
  });

  it("is what both fallbacks mount, so neither fails in silence", () => {
    const source = (file: string) => readFileSync(path.join(process.cwd(), "src/app", file), "utf8");

    expect(source("global-error.tsx")).toContain('<LoggedFailure error={error} what="RetroStack failed to start" />');
    expect(source("error.tsx")).toContain('<LoggedFailure error={error} what="a page failed to render" />');
  });
});
