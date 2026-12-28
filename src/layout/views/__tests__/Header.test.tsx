/**
 * The header, before and after the page comes to life.
 *
 * Which of the navigation and the menu button it drew was decided in script,
 * from the screen's width. The page as built has no screen: it was written
 * out with the desktop navigation, which a phone's stylesheet hides, and no
 * menu button. Until the script ran, a phone had no way into the site.
 */
let smallScreen = false;
jest.mock("@/core/hooks/useMediaQuery", () => ({
  ...jest.requireActual("@/core/hooks/useMediaQuery"),
  useIsSmallScreen: () => smallScreen,
}));
jest.mock("@/core/agent/assistant/components/AssistantLauncher", () => ({ AssistantLauncher: () => null }));
jest.mock("@/layout/menu/RootButtons", () => ({ RootButtons: () => null }));

import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Header } from "../Header";

beforeEach(() => {
  smallScreen = false;
});

describe("the header as it is written into the page", () => {
  it("has the menu button, for a phone that has not run the script yet", () => {
    const html = renderToString(<Header />);

    expect(html).toContain('aria-label="Open menu"');
  });
});

describe("the header on the page", () => {
  it("carries the navigation and the menu button both, each left to the stylesheet to show", () => {
    render(<Header />);

    // Below `lg` the navigation is hidden and the button shown; from `lg` up, the other way round.
    expect(screen.getByRole("navigation")).toHaveClass("hidden", "lg:flex");
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveClass("lg:hidden");
  });

  it("opens the phone's menu from the button", () => {
    smallScreen = true;
    render(<Header />);

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));

    expect(screen.getByRole("dialog", { name: "Navigation menu" })).toBeInTheDocument();
  });

  // The menu locks the page's scrolling while it is open: on a wide screen, where its button is not shown, it must not be there to do so.
  it("keeps the phone's menu out of a wide screen's page", () => {
    render(<Header />);

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));

    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).toBeNull();
  });
});
