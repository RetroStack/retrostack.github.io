/**
 * The binary library's Export All: the owner's button led to a route that did
 * not exist. Only the storage is stood in for, as in the library's own test:
 * the real library hook, filters and filter bar run.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/binary-rom-editor/export-all"));
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

let stored: SerializedBinaryDocument[] = [];
const getAllSerializedDocuments = jest.fn(async (): Promise<SerializedBinaryDocument[]> => stored);
jest.mock("@/tools/binary-editor/lib/storage/documents", () => ({
  indexedDBDocumentStorage: {
    getAllSerializedDocuments: () => getAllSerializedDocuments(),
    backend: async () => "indexeddb",
  },
}));

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { downloads, toasts } from "@/core/lib/__tests__/moduleMocks";
import { createSerializedDocument } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "../Page";

jest.setTimeout(30_000);

beforeEach(() => {
  stored = [
    createSerializedDocument("Kernal", { manufacturer: "Commodore" }),
    createSerializedDocument("Basic", { manufacturer: "Microsoft" }),
    createSerializedDocument("Monitor", { manufacturer: "Commodore" }),
  ];
  toasts.length = 0;
  downloads.length = 0;
  getAllSerializedDocuments.mockReset().mockImplementation(async () => stored);
});

async function open() {
  render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);
  await screen.findByRole("checkbox", { name: /Kernal/ });
  return userEvent.setup();
}

/** The file the page saved, read back. */
async function saved() {
  expect(downloads).toHaveLength(1);
  const { blob, name } = downloads[0]!;
  const text = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
  return { name, file: JSON.parse(text) as { format: string; count: number; documents: SerializedBinaryDocument[] } };
}

const exportButton = () => screen.getByRole("button", { name: /^Export/ });

describe("the binary library's Export All", () => {
  it("is a sub-page of the tool, with the way back to the library", async () => {
    await open();

    expect(screen.getByRole("heading", { level: 1, name: "Export All Documents" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Library" })).toHaveAttribute("href", "/tools/binary-rom-editor");
  });

  it("lists every document, with nothing selected and nothing to export yet", async () => {
    await open();

    expect(screen.getAllByRole("checkbox").map((row) => row.getAttribute("aria-checked"))).toEqual(["false", "false", "false"]);
    expect(exportButton()).toBeDisabled();
  });

  it("saves every document in one dated file once all are selected, and says how many", async () => {
    const user = await open();

    await user.click(screen.getByRole("button", { name: "Select All" }));
    expect(exportButton()).toHaveTextContent("Export (3)");
    await user.click(exportButton());

    const { name, file } = await saved();
    expect(name).toMatch(/^binary-documents-export-\d{4}-\d\d-\d\d\.json$/);
    expect(file).toMatchObject({ format: "retrostack-binary-documents", count: 3 });
    // As stored, in the library's order.
    expect(file.documents).toEqual(stored);
    expect(toasts.map((toast) => toast.message)).toEqual(["Exported 3 documents"]);
  });

  it("exports the documents picked one by one, and only those", async () => {
    const user = await open();

    await user.click(screen.getByRole("checkbox", { name: /Basic/ }));
    await user.click(screen.getByRole("checkbox", { name: /Monitor/ }));
    await user.click(screen.getByRole("checkbox", { name: /Monitor/ }));
    await user.click(exportButton());

    expect((await saved()).file.documents.map((entry) => entry.metadata.name)).toEqual(["Basic"]);
    expect(toasts.map((toast) => toast.message)).toEqual(["Exported 1 document"]);
  });

  it("selects what the filters show with Select All, and keeps what was selected before with Add Filtered", async () => {
    const user = await open();
    await user.click(screen.getByRole("checkbox", { name: /Basic/ }));

    await user.type(screen.getByPlaceholderText(/Search/), "Kern");
    await waitFor(() => expect(screen.queryByRole("checkbox", { name: /Monitor/ })).toBeNull());
    await user.click(screen.getByRole("button", { name: "Add Filtered" }));
    await user.click(exportButton());

    expect((await saved()).file.documents.map((entry) => entry.metadata.name)).toEqual(["Kernal", "Basic"]);
  });

  it("clears the selection", async () => {
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Select All" }));

    await user.click(screen.getByRole("button", { name: "Clear Selection" }));

    expect(exportButton()).toBeDisabled();
  });

  it("says so when the library holds nothing to export", async () => {
    stored = [];
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);

    expect(await screen.findByText("The library holds no documents to export.")).toBeInTheDocument();
  });

  it("says why when the library cannot be read, and offers to try again", async () => {
    getAllSerializedDocuments.mockRejectedValueOnce(new Error("The database is blocked."));
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<ToolProvider config={binaryEditorConfig}><Page /></ToolProvider>);

    expect(await screen.findByText(/The database is blocked\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Try Again|Retry/ })).toBeInTheDocument();
  });
});
