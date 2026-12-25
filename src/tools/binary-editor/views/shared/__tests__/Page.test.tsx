/**
 * The shared-binary landing page.
 *
 * Everything it shows comes out of the URL hash, so the tests build real share
 * links with the tool's own `encodeBinaryData` rather than hand-rolling the
 * payload - a hand-built hash would only be testing the test's encoder.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/binary-rom-editor/shared"));

const toasts: { kind: string; message: string }[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    showToast: (message: string, kind = "info") => toasts.push({ kind, message }),
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const saveDocument = jest.fn<Promise<void>, [BinaryDocument]>(async () => {});
jest.mock("@/tools/binary-editor/lib/storage/documents", () => ({
  indexedDBDocumentStorage: { saveDocument: (doc: BinaryDocument) => saveDocument(doc) },
}));

// `downloadExport` builds a Blob and hands it to a jsdom-unfriendly anchor
// click; its bytes are asserted in `lib/export/__tests__/formats.test.ts`.
const downloadExport = jest.fn();
jest.mock("@/tools/binary-editor/lib/export/formats", () => ({
  downloadExport: (result: unknown) => downloadExport(result),
}));

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { encodeBinaryData } from "@/tools/binary-editor/lib/storage/sharing";
import { ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "../Page";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.setTimeout(30_000);

/** Put a share payload in the URL hash, which is where the page reads it. */
function seedHash(hash: string) {
  window.location.hash = hash ? `#${hash}` : "";
}

beforeEach(() => {
  toasts.length = 0;
  push.mockReset();
  saveDocument.mockReset().mockResolvedValue(undefined);
  downloadExport.mockClear();
  seedHash("");
});

function open() {
  render(<Page />);
  return userEvent.setup();
}

describe("without usable data", () => {
  it("says the link carries nothing", async () => {
    open();
    expect(await screen.findByText(/No shared data found in URL/)).toBeInTheDocument();
  });

  it("says so when the payload cannot be decoded", async () => {
    seedHash("not-a-share-payload");
    open();

    expect(await screen.findByRole("heading", { name: "Unable to Load Shared Data" })).toBeInTheDocument();
    // In words for whoever followed the link: it read "Invalid share format: missing version prefix".
    expect(screen.getByText("This link is damaged or incomplete. Ask the sender for a new link.")).toBeInTheDocument();
  });

  it("offers a way back to the editor from the error state", async () => {
    seedHash("not-a-share-payload");
    open();
    await screen.findByRole("heading", { name: "Unable to Load Shared Data" });

    // Where it leads, in the words every other way back to the library uses: it read "Go to Binary Editor".
    expect(screen.getByRole("button", { name: "Back to Library" })).toBeInTheDocument();
  });
});

describe("with a decodable link", () => {
  const BYTES = ramp(48);

  beforeEach(() => {
    seedHash(encodeBinaryData("Kernal", BYTES, "From a friend"));
  });

  it("names the shared binary and its description", async () => {
    open();
    expect(await screen.findByRole("heading", { name: "Kernal" })).toBeInTheDocument();
    expect(screen.getByText("From a friend")).toBeInTheDocument();
  });

  it("reports the byte count both ways", async () => {
    open();
    await screen.findByRole("heading", { name: "Kernal" });

    expect(screen.getByText("48 bytes")).toBeInTheDocument();
    expect(screen.getByText("48")).toBeInTheDocument();
  });

  it("shows an eight-digit unsigned checksum", async () => {
    open();
    await screen.findByRole("heading", { name: "Kernal" });

    // The `>>> 0` is what keeps this unsigned. Written as `& 0xffffffff` it
    // went back through ToInt32, and a high bit produced a leading "-" and
    // nine characters that `padStart(8)` could never fix.
    // Scoped to the labelled cell: the hex dump's offset column is also eight
    // uppercase hex digits.
    const cell = screen.getByText("Checksum").parentElement!;
    expect(cell.textContent).toMatch(/^Checksum[0-9A-F]{8}$/);
  });

  it("dumps the bytes as hex with their ASCII column", async () => {
    open();
    await screen.findByRole("heading", { name: "Kernal" });

    // The ramp starts 00 01 02 03, none of them printable, so the ASCII column
    // is dots - which is the substitution worth pinning.
    expect(screen.getByText(/00 01 02 03/)).toBeInTheDocument();
  });

  it("saves to the library and opens the saved document", async () => {
    const user = open();
    await screen.findByRole("heading", { name: "Kernal" });

    await user.click(screen.getByRole("button", { name: /Save to Library/ }));

    await waitFor(() => expect(saveDocument).toHaveBeenCalled());
    const saved = saveDocument.mock.calls[0][0];
    expect(saved.name).toBe("Kernal");
    expect(Array.from(saved.data)).toEqual(Array.from(BYTES));
    // The library route ignores `?id=`, so this goes straight to the editor.
    expect(push).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${saved.id}`);
    expect(toasts).toContainEqual({ kind: "success", message: "Saved to library" });
  });

  it("carries the shared description onto the saved document", async () => {
    const user = open();
    await screen.findByRole("heading", { name: "Kernal" });

    await user.click(screen.getByRole("button", { name: /Save to Library/ }));

    await waitFor(() => expect(saveDocument).toHaveBeenCalled());
    expect(saveDocument.mock.calls[0][0].metadata.description).toBe("From a friend");
  });

  it("reports a failed save instead of navigating away", async () => {
    saveDocument.mockRejectedValue(new Error("database is closed"));
    const user = open();
    await screen.findByRole("heading", { name: "Kernal" });

    await user.click(screen.getByRole("button", { name: /Save to Library/ }));

    // What failed, and why. It showed the reason alone, as if that were a sentence.
    await waitFor(() => expect(toasts).toContainEqual({ kind: "error", message: "Could not add it to the library: database is closed" }));
    expect(push).not.toHaveBeenCalled();
  });

  it("downloads the shared bytes under the shared name", async () => {
    const user = open();
    await screen.findByRole("heading", { name: "Kernal" });

    await user.click(screen.getByRole("button", { name: /Download/ }));

    expect(downloadExport).toHaveBeenCalledWith(
      expect.objectContaining({ fileName: "Kernal.bin", isText: false }),
    );
    expect(toasts).toContainEqual({ kind: "success", message: "File downloaded" });
  });
});

describe("a share without a description", () => {
  it("falls back to naming the share link as the source", async () => {
    seedHash(encodeBinaryData("Kernal", ramp(8)));
    const user = open();
    await screen.findByRole("heading", { name: "Kernal" });

    await user.click(screen.getByRole("button", { name: /Save to Library/ }));

    await waitFor(() => expect(saveDocument).toHaveBeenCalled());
    expect(saveDocument.mock.calls[0][0].metadata.description).toBe("Imported from share link");
  });
});
