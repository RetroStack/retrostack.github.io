/**
 * The Disassembler with a file longer than a 16-bit address reaches.
 *
 * Such a file was listed round and round, the same addresses over again. It
 * is listed as far as an address reaches, and the page says so. What the
 * listing then holds is the library's to get right, and is tested there; the
 * page draws every row it is given, so here it is given one.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Page } from "@/tools/ide/views/disassembler/Page";
import type { DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/tools/ide/lib/disassembler/disassembly", () => ({
  ...jest.requireActual<typeof import("@/tools/ide/lib/disassembler/disassembly")>("@/tools/ide/lib/disassembler/disassembly"),
  disassembleBinary: (): DisassembledInstruction[] => [{ address: 0, bytes: [0x00], mnemonic: "NOP", operands: "", size: 1 }],
}));

const NOTE = "Only the first 64 KB is listed: that is all a 16-bit address reaches.";

async function loadBinary(length: number) {
  const input = document.querySelector("input[type='file']") as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File([new Uint8Array(length)], "rom.bin")] } });
  await waitFor(() => expect(screen.queryByText(/Load a binary file to begin/)).not.toBeInTheDocument());
}

it("says that a file of more than 64 KB is listed only as far as an address reaches", async () => {
  render(<Page />);

  await loadBinary(0x10000 + 16);

  expect(screen.getByText("(65,552 bytes)")).toBeInTheDocument();
  expect(screen.getByText(NOTE)).toBeInTheDocument();
});

it("says nothing of it for a file of exactly 64 KB, which is listed whole", async () => {
  render(<Page />);

  await loadBinary(0x10000);

  expect(screen.getByText("(65,536 bytes)")).toBeInTheDocument();
  expect(screen.queryByText(NOTE)).toBeNull();
});
