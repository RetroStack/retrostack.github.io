/**
 * Copy Details: what a report needs of the browser, the build and the
 * failure, put on the clipboard by one button.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CopyDetailsButton } from "../CopyDetailsButton";
import { gatherDiagnostics } from "../gatherDiagnostics";
import { BUILD_ID } from "@/core/lib/support/issueUrl";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";

function withClipboard(writeText: jest.Mock | undefined) {
  Object.defineProperty(navigator, "clipboard", { value: writeText ? { writeText } : undefined, configurable: true });
}

afterEach(() => {
  setFileSystem(null);
  window.history.replaceState(null, "", "/");
});

describe("gatherDiagnostics", () => {
  it("says Files is not open where no page has opened it, and how it stores once one has", async () => {
    expect((await gatherDiagnostics()).files).toBe("not-open");

    setFileSystem(await createMemoryFileSystem());
    expect((await gatherDiagnostics()).files).toBe("stored");

    // The store a browser without IndexedDB is given: gone with the tab.
    setFileSystem(await createMemoryFileSystem({ persistent: false }));
    expect((await gatherDiagnostics()).files).toBe("session-only");
  });

  it("says whether the browser has WebMCP, through the agent's own way of looking", async () => {
    expect((await gatherDiagnostics()).webmcp).toBe(false);

    Object.defineProperty(document, "modelContext", { value: { registerTool: () => undefined }, configurable: true });
    try {
      expect((await gatherDiagnostics()).webmcp).toBe(true);
    } finally {
      Reflect.deleteProperty(document, "modelContext");
    }
  });
});

describe("CopyDetailsButton", () => {
  it("copies the build, the page without its query, the browser and the error, and says it did", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    withClipboard(writeText);
    window.history.replaceState(null, "", "/tools/character-rom-editor/edit/?id=secret#fragment");
    render(<CopyDetailsButton error={new TypeError("x is not a function")} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy Details" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toContain(`Build: ${BUILD_ID}`);
    expect(copied).toContain(`Page: ${window.location.origin}/tools/character-rom-editor/edit/`);
    expect(copied).not.toContain("secret");
    expect(copied).toContain(`Browser: ${navigator.userAgent}`);
    expect(copied).toContain("Error: TypeError: x is not a function");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("The details are on the clipboard. Paste them into your report.");
  });

  it("says that nothing was copied, and why, where the browser gives no clipboard", async () => {
    withClipboard(undefined);
    document.execCommand = jest.fn().mockReturnValue(false);
    render(<CopyDetailsButton />);

    fireEvent.click(screen.getByRole("button", { name: "Copy Details" }));

    expect(await screen.findByRole("button", { name: "Copy Failed" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/^Nothing was copied\. Clipboard access/);
  });

  it("says nothing until it is pressed", () => {
    render(<CopyDetailsButton />);

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
