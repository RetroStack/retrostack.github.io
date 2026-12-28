/**
 * A content page on paper.
 *
 * Only a tool's report had rules for printing. A catalogue or datasheet page
 * printed the site's fixed header across the top of its first sheet, and the
 * footer's columns of links at the end.
 */
jest.mock("@/layout/views/Header", () => ({ Header: () => <header data-testid="site-header" /> }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => <footer data-testid="site-footer" /> }));

import { render, screen } from "@testing-library/react";
import { PageLayout } from "@/layout/PageLayout";

/** Whether an element is left off the printed page: it, or something around it, is hidden in print. */
const leftOffPaper = (element: HTMLElement) => element.closest(".print\\:hidden") !== null;

it("prints the page's own content, without the site's header and footer", () => {
  render(
    <PageLayout title="2764" backUrl="/resources/components" backText="Back to Components">
      <p>An 8K EPROM.</p>
    </PageLayout>,
  );

  expect(leftOffPaper(screen.getByTestId("site-header"))).toBe(true);
  expect(leftOffPaper(screen.getByTestId("site-footer"))).toBe(true);
  expect(leftOffPaper(screen.getByRole("heading", { level: 1 }))).toBe(false);
  expect(leftOffPaper(screen.getByText("An 8K EPROM."))).toBe(false);
});

it("leaves the page as it was on a screen: what hides them takes no room of its own", () => {
  render(
    <PageLayout title="2764" backUrl="/resources/components">
      <p>An 8K EPROM.</p>
    </PageLayout>,
  );

  for (const part of [screen.getByTestId("site-header"), screen.getByTestId("site-footer")]) {
    expect(part.closest(".print\\:hidden")).toHaveClass("contents");
  }
});
