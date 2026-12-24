/**
 * What jsdom lacks and every suite is given: `jest.setup.ts` puts inert
 * stand-ins where a browser has a ResizeObserver, scrollIntoView and pointer
 * capture. Some thirty suites each declared their own, in three styles.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

describe("the stand-ins every suite starts with", () => {
  it("are there, and do nothing", () => {
    const observer = new ResizeObserver(() => {
      throw new Error("jsdom has no layout, so nothing is ever observed");
    });
    const element = document.createElement("div");

    expect(() => {
      observer.observe(element);
      observer.unobserve(element);
      observer.disconnect();
      element.scrollIntoView();
      element.setPointerCapture(1);
      element.releasePointerCapture(1);
    }).not.toThrow();
  });

  it("are declared once: no suite has an inert ResizeObserver of its own", () => {
    function suites(dir: string): string[] {
      return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === "node_modules" ? [] : suites(full);
        return /(\.test\.tsx?|setup\.ts)$/.test(entry.name) ? [full] : [];
      });
    }
    const root = path.join(process.cwd(), "src");
    // A class whose observe() does nothing. One that records or answers is a suite's own business.
    const inert = /\bobserve\(\)(: void)? \{\}/;
    const declaring = suites(root)
      .filter((file) => inert.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file));

    expect(declaring).toEqual([]);
  });
});
