/**
 * The modal the library and the editor both open, plus one that nothing opens.
 *
 * Each is rendered against props rather than through a page, because each takes
 * everything it shows from props - there is no state behind them for a page to
 * own. What is asserted is the behaviour a modal adds on top of its props: a
 * form that resets, checksums of the file or of the selection.
 */
jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { execFileSync } from "node:child_process";
import { MetadataEditModal } from "../MetadataEditModal";
import { ChecksumModal } from "../ChecksumModal";
import { ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import type { BinaryDocumentMetadata } from "@/tools/binary-editor/lib/types";

jest.setTimeout(30_000);

describe("MetadataEditModal", () => {
  const metadata: BinaryDocumentMetadata = {
    id: "doc-1",
    name: "Kernal",
    fileName: "kernal.bin",
    fileSize: 8192,
    origin: "uploaded",
    createdAt: 0,
    updatedAt: 0,
    description: "The C64 kernal",
    manufacturer: "Commodore",
  };
  const onSave = jest.fn();
  const onClose = jest.fn();

  function open(overrides: Partial<React.ComponentProps<typeof MetadataEditModal>> = {}) {
    render(<MetadataEditModal isOpen onClose={onClose} metadata={metadata} onSave={onSave} {...overrides} />);
    return userEvent.setup();
  }

  beforeEach(() => {
    onSave.mockClear();
    onClose.mockClear();
  });

  it("opens on the document's current values", () => {
    open();
    expect(screen.getByDisplayValue("Kernal")).toBeInTheDocument();
    expect(screen.getByDisplayValue("The C64 kernal")).toBeInTheDocument();
  });

  it("renders nothing without metadata to edit", () => {
    open({ metadata: null });
    expect(screen.queryByDisplayValue("Kernal")).not.toBeInTheDocument();
  });

  it("hands back the whole metadata object, with the edit applied", async () => {
    const user = open();
    const field = screen.getByDisplayValue("Kernal");
    await user.clear(field);
    await user.type(field, "Kernal v2");

    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: "doc-1", name: "Kernal v2" }));
  });

  it("says so when the details could not be stored, and keeps what was typed", async () => {
    // The save was not waited for: a write that failed was an unhandled
    // rejection, and the page said "Metadata saved" regardless.
    onSave.mockRejectedValueOnce(new Error("The storage is full."));
    const user = open();
    const field = screen.getByDisplayValue("Kernal");
    await user.clear(field);
    await user.type(field, "Kernal v2");

    await user.click(screen.getByRole("button", { name: /save/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the document details: The storage is full.");
    expect(screen.getByDisplayValue("Kernal v2")).toBeInTheDocument();
    // And it can be tried again.
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("cannot be confirmed twice while the save it asked for is running", async () => {
    let finish!: () => void;
    onSave.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const user = open();

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    await act(async () => finish());
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe("ChecksumModal", () => {
  it("is rendered by the edit page", () => {
    /*
     * The modal was complete and unwired for a long time: no page imported
     * it, and this test said so, to go red the day someone wired it up. That
     * day came. It now says the opposite, and goes red if the page drops it.
     */
    const hits = execFileSync("git", ["grep", "-l", "-E", "<ChecksumModal", "--", "src/"], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean)
      .filter((path) => !path.includes("__tests__/"));

    expect(hits).toEqual(["src/tools/binary-editor/views/edit/Page.tsx"]);
  });

  // A browser without Web Crypto, or one that refuses it, left four dashes and no word.
  it("says so when the checksums cannot be calculated, in place of four dashes", async () => {
    const digest = jest.spyOn(crypto.subtle, "digest").mockRejectedValue(new Error("digest refused"));

    render(<ChecksumModal isOpen onClose={jest.fn()} data={ramp(64)} fileName="kernal.bin" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("The checksums could not be calculated: digest refused");
    digest.mockRestore();
  });

  it("calculates the whole file's checksums", async () => {
    render(<ChecksumModal isOpen onClose={jest.fn()} data={ramp(64)} fileName="kernal.bin" />);

    expect(screen.getByText("kernal.bin")).toBeInTheDocument();
    // Real WebCrypto, installed by jest.setup - so these are the true digests.
    await waitFor(() => expect(screen.queryAllByText("Calculating...")).toHaveLength(0));
    expect(screen.getByText(/^[0-9a-fA-F]{64}$/)).toBeInTheDocument();
  });

  it("opens on the selection when there is one, and can switch back to the file", async () => {
    const user = userEvent.setup();
    render(
      <ChecksumModal
        isOpen
        onClose={jest.fn()}
        data={ramp(64)}
        selection={{ start: 0, end: 15, anchor: 0 }}
        fileName="kernal.bin"
      />,
    );

    // Sixteen bytes, not sixty-four: an open selection is what the user is
    // asking about.
    expect(await screen.findByText("Selection")).toBeInTheDocument();
    expect(screen.getByText("(16 bytes)")).toBeInTheDocument();
    // Said, and not only colored: the two are a group named for what they choose.
    const scope = within(screen.getByRole("group", { name: "Checksum of" }));
    expect(scope.getByRole("button", { name: /^Selection/ })).toHaveAttribute("aria-pressed", "true");
    expect(scope.getByRole("button", { name: "Entire File" })).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByRole("button", { name: "Entire File" }));
    expect(scope.getByRole("button", { name: "Entire File" })).toHaveAttribute("aria-pressed", "true");
    expect(scope.getByRole("button", { name: /^Selection/ })).toHaveAttribute("aria-pressed", "false");

    await waitFor(() => expect(screen.getByText("kernal.bin")).toBeInTheDocument());
  });

  it("offers no selection tab without a selection", () => {
    render(<ChecksumModal isOpen onClose={jest.fn()} data={ramp(64)} />);
    expect(screen.queryByRole("button", { name: "Entire File" })).not.toBeInTheDocument();
  });
});
