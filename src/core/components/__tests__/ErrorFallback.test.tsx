/*
 * What a page shows in place of itself when it fails. The site's header is
 * drawn by each page, so the fallback replaced the navigation too: it
 * offered "Try Again" and "Reload Page" and no way anywhere else, and no way
 * to tell anybody. And when the failure was a deploy having removed the code
 * the open page needed, "Try Again" could only fail again.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ErrorFallback } from "../ErrorFallback";
import { BUILD_ID } from "@/core/lib/support/issueUrl";

const boom = new Error("IndexedDB is not available");

describe("ErrorFallback", () => {
  it("says what happened, in the words it is given, and shows the error's own", () => {
    render(<ErrorFallback error={boom} onRetry={() => {}} title="Editor Error" message="The character editor encountered an error." hint="Your work may have been auto-saved." />);

    expect(screen.getByRole("heading", { name: "Editor Error", level: 2 })).toBeInTheDocument();
    expect(screen.getByText("The character editor encountered an error. Your work may have been auto-saved.")).toBeInTheDocument();
    expect(screen.getByText("IndexedDB is not available")).toBeInTheDocument();
  });

  it("has words of its own when it is given none", () => {
    render(<ErrorFallback error={boom} onRetry={() => {}} />);

    expect(screen.getByRole("heading", { name: "Something Went Wrong" })).toBeInTheDocument();
    expect(screen.getByText("An unexpected error occurred. Please try again.")).toBeInTheDocument();
  });

  it("is headed as a page where it stands for a whole page", () => {
    render(<ErrorFallback error={boom} onRetry={() => {}} headingLevel={1} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Something Went Wrong");
  });

  it("tries again on request", () => {
    const onRetry = jest.fn();
    render(<ErrorFallback error={boom} onRetry={onRetry} />);

    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Reload Page" })).toBeInTheDocument();
  });

  it("offers the ways out the header would have: Home and Tools, as plain links that load a fresh page", () => {
    render(<ErrorFallback error={boom} onRetry={() => {}} />);
    const ways = within(screen.getByRole("navigation", { name: "Other places to go" }));

    expect(ways.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(ways.getByRole("link", { name: "Tools" })).toHaveAttribute("href", "/tools/");
  });

  it("offers to report it, with the page, the browser and the build filled in", () => {
    window.history.replaceState(null, "", "/tools/character-rom-editor/edit/?id=secret#fragment");
    render(<ErrorFallback error={boom} onRetry={() => {}} />);

    const report = screen.getByRole("link", { name: "Report a Bug (opens in a new tab)" });
    const address = new URL(report.getAttribute("href")!);

    expect(address.pathname).toMatch(/\/issues\/new$/);
    expect(address.searchParams.get("template")).toBe("bug-report.yml");
    expect(address.searchParams.get("tool")).toBe("Character ROM Editor");
    // The page without its query or fragment: a share link carries a document there, and an issue is public.
    expect(address.searchParams.get("url")).toBe(`${window.location.origin}/tools/character-rom-editor/edit/`);
    expect(address.searchParams.get("browser")).toBe(navigator.userAgent);
    expect(address.searchParams.get("build")).toBeTruthy();
    expect(report).toHaveAttribute("target", "_blank");
    expect(report).toHaveAttribute("rel", "noopener noreferrer");
    window.history.replaceState(null, "", "/");
  });

  // In production the fallback shows no stack and said nothing of the build: a report had to be written from memory.
  it("offers the details a report needs, the failure with them, to copy", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<ErrorFallback error={boom} onRetry={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy Details" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain(`Build: ${BUILD_ID}`);
    expect(writeText.mock.calls[0][0]).toContain("Error: Error: IndexedDB is not available");
  });

  describe("when the site was updated under an open page", () => {
    const gone = Object.assign(new Error("Loading chunk 4821 failed."), { name: "ChunkLoadError" });

    it("says an update arrived, whatever words it was given", () => {
      render(<ErrorFallback error={gone} onRetry={() => {}} title="Editor Error" message="The character editor encountered an error." />);

      expect(screen.getByRole("heading", { name: "RetroStack Was Updated" })).toBeInTheDocument();
      expect(screen.getByText(/A new version arrived while this page was open/)).toBeInTheDocument();
      expect(screen.queryByText("Editor Error")).toBeNull();
    });

    it("offers the reload that fetches it, and not a retry that cannot", () => {
      render(<ErrorFallback error={gone} onRetry={() => {}} />);

      expect(screen.getByRole("button", { name: "Reload Page" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Try Again" })).toBeNull();
    });
  });
});
