/*
 * The page for a failure of the root layout itself. Nothing of the site is
 * there to lean on, so it had a retry and no more: no reload, no way home,
 * nowhere to report it, and "Try again" for code a deploy had removed.
 */
import { renderToString } from "react-dom/server";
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
