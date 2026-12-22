/**
 * The year in the footer, across a New Year.
 *
 * The site is a static export: its pages are rendered once, when it is built,
 * and brought to life in the visitor's browser. The footer computed the year
 * in both places. A page built in December and opened in January rendered one
 * year on the server and another in the browser, and React reports that as a
 * hydration error on every page of the site.
 */
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { FooterYear } from "../Footer";

function at(year: number) {
  jest.useFakeTimers({ now: new Date(year, 0, 2) });
}

describe("FooterYear", () => {
  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = "";
  });

  it("shows the year it is", () => {
    at(2031);
    expect(renderToString(<FooterYear />)).toContain("2031");
  });

  it("opens a page built last year without a hydration error, and shows this year", async () => {
    at(2026);
    const container = document.createElement("div");
    container.innerHTML = renderToString(<FooterYear />);
    document.body.appendChild(container);
    expect(container.textContent).toBe("2026");

    at(2027);
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const recovered: unknown[] = [];
    await act(async () => {
      hydrateRoot(container, <FooterYear />, { onRecoverableError: (problem) => recovered.push(problem) });
    });

    expect(recovered).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    expect(container.textContent).toBe("2027");
    error.mockRestore();
  });
});
