/** @jest-environment jsdom */

/**
 * The client binder between the route pages and `ToolPageWrapper`.
 *
 * It exists because `chiptuneToolConfig` carries function properties, which
 * React cannot serialize across the server/client boundary — importing the
 * config from inside a client module is what keeps the route pages server
 * components able to export `metadata`.
 */
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { ChiptuneToolWrapper } from "../ChiptuneToolWrapper";

jest.mock("@/core/components/ToolPageWrapper", () => ({
  ToolPageWrapper: ({ config, children }: { config: { id: string }; children: ReactNode }) => (
    <div data-testid="tool-page-wrapper" data-tool={config.id}>
      {children}
    </div>
  ),
}));

describe("ChiptuneToolWrapper", () => {
  it("wraps its children in the tool page wrapper, carrying the tool's config", () => {
    render(
      <ChiptuneToolWrapper>
        <p>The studio</p>
      </ChiptuneToolWrapper>,
    );

    expect(screen.getByText("The studio")).toBeInTheDocument();
    expect(screen.getByTestId("tool-page-wrapper")).toHaveAttribute("data-tool", "chiptune");
  });
});
