/**
 * The import hub.
 *
 * The parsers are covered in `lib/import/__tests__`; what is under test here is
 * the page around them - the format the user picks, the size cap this route
 * used not to have, the preview and its editable name, and what reaches storage
 * when the import is confirmed.
 *
 * Files are handed to the input with `fireEvent.change` rather than
 * `userEvent.upload`, because `upload` honours the `accept` attribute and drops
 * a rejected file before the handler ever runs - which is exactly the case the
 * format-specific `accept` tests need to reach.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/binary-rom-editor/import"));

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

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import { ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "../Page";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.setTimeout(30_000);

beforeEach(() => {
  toasts.length = 0;
  push.mockReset();
  saveDocument.mockReset().mockResolvedValue(undefined);
});

function open() {
  render(
    <ToolProvider config={binaryEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  return userEvent.setup();
}

function fileInput(): HTMLInputElement {
  return document.querySelector('input[type="file"]') as HTMLInputElement;
}

/** The dashed box that takes the file. */
const uploadZone = () => screen.getByRole("button", { name: /Click to upload a file/ });

/** Hand a file to the input the way the browser would. */
function choose(file: File) {
  fireEvent.change(fileInput(), { target: { files: [file] } });
}

/** A file of a stated size without allocating its bytes. */
function fileOfSize(name: string, size: number): File {
  const file = new File([Buffer.from([0])], name);
  Object.defineProperty(file, "size", { value: size });
  return file;
}

/** Eight bytes of Intel HEX, plus the end-of-file record. */
const INTEL_HEX = ":080000000102030405060708D4\n:00000001FF\n";

describe("choosing a format", () => {
  it("offers every import format, auto-detection first", () => {
    open();
    expect(screen.getByText("Auto-Detect")).toBeInTheDocument();
    expect(screen.getByText("Intel HEX")).toBeInTheDocument();
    expect(screen.getByText("Motorola S-Record")).toBeInTheDocument();
    expect(screen.getByText("C/C++ Array")).toBeInTheDocument();
    expect(screen.getByText("Assembly Data")).toBeInTheDocument();
    expect(screen.getByText("Hex Dump")).toBeInTheDocument();
  });

  it("accepts anything while auto-detecting", () => {
    open();
    // No `accept`: the point of auto-detection is that the user need not know.
    expect(fileInput()).not.toHaveAttribute("accept");
  });

  it("narrows the file picker once a format is chosen", async () => {
    const user = open();
    await user.click(screen.getByText("Intel HEX"));
    expect(fileInput().getAttribute("accept")).toContain(".hex");
  });
});

describe("the upload zone", () => {
  /*
   * It was a label over a hidden picker: a click opened it, and nothing else
   * could. The hidden picker takes no focus and the label is not a control,
   * so there was no way in from the keyboard.
   */
  it("is a button in the tab order that opens the picker on Enter and on Space", () => {
    open();
    const opened = jest.spyOn(fileInput(), "click").mockImplementation(() => {});

    expect(uploadZone()).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(uploadZone(), { key: "Enter" });
    fireEvent.keyDown(uploadZone(), { key: " " });

    expect(opened).toHaveBeenCalledTimes(2);
  });

  it("says in its name which format it expects", async () => {
    const user = open();
    expect(uploadZone()).toHaveAccessibleName(expect.stringContaining("Format will be detected automatically"));

    await user.click(screen.getByText("Intel HEX"));

    expect(uploadZone()).toHaveAccessibleName(expect.stringContaining("Expected format: Intel HEX"));
  });

  it("names the format as the card that was chosen does", async () => {
    const user = open();

    // It said "C/C++ Header" under this card, "Binary" and "Assembly" under the two beside it.
    for (const card of ["C/C++ Array", "Binary File", "Assembly Data"]) {
      await user.click(screen.getByText(card));
      expect(uploadZone()).toHaveAccessibleName(expect.stringContaining(`Expected format: ${card}`));
    }
  });

  it("takes a file dropped on it", async () => {
    open();

    fireEvent.drop(uploadZone(), { dataTransfer: { files: [new File([Buffer.from(ramp(64))], "kernal.bin")] } });

    expect(await screen.findByText("Import Preview")).toBeInTheDocument();
    expect(screen.getByDisplayValue("kernal")).toBeInTheDocument();
  });

  it("empties its picker after a file that did not parse, so the same file can be chosen again", async () => {
    // Wrong format chosen, an error, the right format chosen, the same file again: a picker
    // that still holds the file fires nothing, and the page looked dead.
    const user = open();
    await user.click(screen.getByText("Intel HEX"));
    const emptied = jest.fn();
    Object.defineProperty(fileInput(), "value", { configurable: true, get: () => "C:\\fakepath\\notes.txt", set: emptied });

    choose(new File(["this is not hex"], "notes.txt"));

    await waitFor(() => expect(emptied).toHaveBeenCalledWith(""));
  });

  it("takes no other file while one is being read", async () => {
    open();
    const opened = jest.spyOn(fileInput(), "click").mockImplementation(() => {});
    const slow = new File([Buffer.from([0])], "slow.bin");
    Object.defineProperty(slow, "arrayBuffer", { value: () => new Promise<ArrayBuffer>(() => {}) });

    choose(slow);

    const reading = await screen.findByRole("button", { name: /Processing/ });
    expect(reading).toHaveAttribute("aria-disabled", "true");
    fireEvent.keyDown(reading, { key: "Enter" });
    fireEvent.click(reading);
    expect(opened).not.toHaveBeenCalled();

    fireEvent.drop(reading, { dataTransfer: { files: [new File([Buffer.from(ramp(8))], "other.bin")] } });
    expect(screen.queryByText("Import Preview")).toBeNull();
    expect(fileInput()).toBeDisabled();
  });
});

describe("reading a file", () => {
  it("refuses one over the maximum size, which this route used to allow", async () => {
    open();
    choose(fileOfSize("huge.bin", 20 * 1024 * 1024));

    expect(await screen.findByText("File too large. Maximum size is 16 MB.")).toBeInTheDocument();
    expect(screen.queryByText("Import Preview")).not.toBeInTheDocument();
  });

  it("previews a binary file with a name taken from the filename", async () => {
    open();
    choose(new File([Buffer.from(ramp(64))], "kernal.bin"));

    expect(await screen.findByText("Import Preview")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Enter document name")).toHaveValue("kernal");
  });

  // Addresses read 0x00c0 here and 0x00C0 everywhere else in the tool.
  it("writes a file's addresses in capitals, as the editor does", async () => {
    open();
    // Eight bytes at 0x00C0.
    choose(new File([":0800C0000102030405060708" + "14" + "\n:00000001FF\n"], "high.hex"));
    await screen.findByText("Import Preview");

    expect(screen.getByText("Address Range:").nextElementSibling).toHaveTextContent("0x00C0 - 0x00C7");
  });

  it("parses Intel HEX and reports the format it detected", async () => {
    open();
    choose(new File([INTEL_HEX], "rom.hex"));

    await screen.findByText("Import Preview");
    // By its name, as the cards have it. The preview showed the format's id, "intel-hex".
    expect(screen.getByText("Format:").parentElement).toHaveTextContent("Format:Intel HEX");
    expect(screen.queryByText("intel-hex")).not.toBeInTheDocument();
  });

  it("explains a file it cannot parse in the chosen format", async () => {
    const user = open();
    await user.click(screen.getByText("Intel HEX"));

    choose(new File(["this is not a hex file"], "rom.hex"));

    await waitFor(() => expect(screen.queryByText("Import Preview")).not.toBeInTheDocument());
    expect(screen.getByRole("main").textContent).toMatch(/record|hex|invalid/i);
  });
});

describe("confirming the import", () => {
  /** Pick a binary file and wait for the preview. */
  async function preview() {
    const user = open();
    choose(new File([Buffer.from(ramp(64))], "kernal.bin"));
    await screen.findByText("Import Preview");
    return user;
  }

  it("saves the bytes that were parsed", async () => {
    const user = await preview();
    await user.click(screen.getByRole("button", { name: "Import to Library" }));

    await waitFor(() => expect(saveDocument).toHaveBeenCalled());
    expect(Array.from(saveDocument.mock.calls[0][0].data)).toEqual(Array.from(ramp(64)));
  });

  it("uses the name the user edited, not the filename", async () => {
    const user = await preview();
    const field = screen.getByPlaceholderText("Enter document name");
    await user.clear(field);
    await user.type(field, "Kernal v2");

    await user.click(screen.getByRole("button", { name: "Import to Library" }));

    await waitFor(() => expect(saveDocument).toHaveBeenCalled());
    expect(saveDocument.mock.calls[0][0].name).toBe("Kernal v2");
  });

  it("will not import under an empty name", async () => {
    const user = await preview();
    await user.clear(screen.getByPlaceholderText("Enter document name"));

    expect(screen.getByRole("button", { name: "Import to Library" })).toBeDisabled();
  });

  it("tags a non-binary import with the format it came from", async () => {
    const user = open();
    choose(new File([INTEL_HEX], "rom.hex"));
    await screen.findByText("Import Preview");

    await user.click(screen.getByRole("button", { name: "Import to Library" }));

    await waitFor(() => expect(saveDocument).toHaveBeenCalled());
    expect(saveDocument.mock.calls[0][0].metadata.tags).toEqual(["imported-intel-hex"]);
  });

  it("leaves a raw binary untagged, because there is no format to record", async () => {
    const user = await preview();
    await user.click(screen.getByRole("button", { name: "Import to Library" }));

    await waitFor(() => expect(saveDocument).toHaveBeenCalled());
    expect(saveDocument.mock.calls[0][0].metadata.tags).toBeUndefined();
  });

  it("confirms the import and offers both ways on", async () => {
    const user = await preview();
    await user.click(screen.getByRole("button", { name: "Import to Library" }));

    expect(await screen.findByText("Import Successful!")).toBeInTheDocument();
    expect(toasts[0].kind).toBe("success");
    expect(screen.getByRole("button", { name: "Import Another" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to Library" })).toBeInTheDocument();
  });

  // The import ended on a page with two ways on, and neither led to the document it had just made.
  it("opens what it imported in the editor, by the id it was saved under", async () => {
    const user = await preview();
    await user.click(screen.getByRole("button", { name: "Import to Library" }));
    await screen.findByText("Import Successful!");

    await user.click(screen.getByRole("button", { name: "Open in Editor" }));

    const saved = saveDocument.mock.calls[0][0];
    expect(push).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${saved.id}`);
  });

  it("returns to an empty form on Import Another", async () => {
    const user = await preview();
    await user.click(screen.getByRole("button", { name: "Import to Library" }));
    await screen.findByText("Import Successful!");

    await user.click(screen.getByRole("button", { name: "Import Another" }));

    expect(screen.queryByText("Import Successful!")).not.toBeInTheDocument();
    expect(screen.queryByText("Import Preview")).not.toBeInTheDocument();
  });

  it("goes to the library when asked", async () => {
    const user = await preview();
    await user.click(screen.getByRole("button", { name: "Import to Library" }));
    await screen.findByText("Import Successful!");

    await user.click(screen.getByRole("button", { name: "Go to Library" }));

    expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor");
  });

  /*
   * The save's catch set the page's error, and the only place that draws it is
   * the file form, which is not there while a preview is. So Import to Library
   * came back on after a failed save and nothing else changed.
   */
  it("says why the library did not take the document, and keeps the preview to try again", async () => {
    saveDocument.mockRejectedValue(new Error("database is closed"));
    const user = await preview();

    await user.click(screen.getByRole("button", { name: "Import to Library" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not add it to the library: database is closed");
    expect(screen.queryByText("Import Successful!")).not.toBeInTheDocument();
    expect(screen.getByText("Import Preview")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import to Library" })).toBeEnabled();
    expect(toasts.filter((toast) => toast.kind === "success")).toEqual([]);
  });

  it("says that the browser's storage is full, and what to do about it", async () => {
    saveDocument.mockRejectedValue(new DOMException("The quota has been exceeded.", "QuotaExceededError"));
    const user = await preview();

    await user.click(screen.getByRole("button", { name: "Import to Library" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not add it to the library: the browser's storage is full. Delete documents you no longer need, then try again.",
    );
  });

  it("takes the reason away once the save goes through", async () => {
    saveDocument.mockRejectedValueOnce(new Error("database is closed"));
    const user = await preview();
    await user.click(screen.getByRole("button", { name: "Import to Library" }));
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Import to Library" }));

    expect(await screen.findByText("Import Successful!")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("abandons the preview on Cancel", async () => {
    const user = await preview();
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByText("Import Preview")).not.toBeInTheDocument();
    expect(saveDocument).not.toHaveBeenCalled();
  });
});
