import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VfsBreadcrumbs } from "../VfsBreadcrumbs";

describe("VfsBreadcrumbs", () => {
  it("shows the root alone when that is where you are", () => {
    render(<VfsBreadcrumbs path="/" onNavigate={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Files" })).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("names every folder on the way down", () => {
    render(<VfsBreadcrumbs path="/Songs/Demos/Loops" onNavigate={jest.fn()} />);

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Files",
      "Songs",
      "Demos",
      "Loops",
    ]);
  });

  it("marks only the folder you are in as current", () => {
    render(<VfsBreadcrumbs path="/Songs/Demos" onNavigate={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Demos" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Songs" })).not.toHaveAttribute("aria-current");
  });

  it("navigates to the ancestor that was clicked, not to its name", async () => {
    const onNavigate = jest.fn();
    render(<VfsBreadcrumbs path="/Songs/Demos/Loops" onNavigate={onNavigate} />);

    await userEvent.click(screen.getByRole("button", { name: "Demos" }));

    expect(onNavigate).toHaveBeenCalledWith("/Songs/Demos");
  });

  it("goes home from the root crumb", async () => {
    const onNavigate = jest.fn();
    render(<VfsBreadcrumbs path="/Songs/Demos" onNavigate={onNavigate} />);

    await userEvent.click(screen.getByRole("button", { name: "Files" }));

    expect(onNavigate).toHaveBeenCalledWith("/");
  });

  it("takes the root's name from the caller, since a dialog calls it something else", () => {
    render(<VfsBreadcrumbs path="/" onNavigate={jest.fn()} rootLabel="All files" />);
    expect(screen.getByRole("button", { name: "All files" })).toBeInTheDocument();
  });

  it("keeps two folders of the same name apart by their full path", async () => {
    const onNavigate = jest.fn();
    render(<VfsBreadcrumbs path="/Demos/Songs/Demos" onNavigate={onNavigate} />);

    const [outer, inner] = screen.getAllByRole("button", { name: "Demos" });
    await userEvent.click(outer);
    expect(onNavigate).toHaveBeenLastCalledWith("/Demos");

    await userEvent.click(inner);
    expect(onNavigate).toHaveBeenLastCalledWith("/Demos/Songs/Demos");
  });
});
