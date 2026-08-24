/** @jest-environment jsdom */

import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { NoticeBanner } from "@/tools/logic/components/shared/NoticeBanner";

describe("NoticeBanner", () => {
  it("renders nothing without a notice", () => {
    const { container } = render(<NoticeBanner notice={null} onDismiss={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the title and detail as an alert", () => {
    render(<NoticeBanner notice={{ kind: "error", title: "Could not open a.json", detail: "Not a Logic Simulator schematic file" }} onDismiss={() => {}} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Could not open a.json");
    expect(alert).toHaveTextContent("Not a Logic Simulator schematic file");
  });

  it("dismisses through its button", () => {
    const onDismiss = jest.fn();
    render(<NoticeBanner notice={{ kind: "warning", title: "Heads up" }} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss notice" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
