/**
 * The Assembly Converter reads a file and writes one.
 *
 * It was paste in and copy out: a source file had to be opened in something
 * else to get its text, and the converted program pasted somewhere to become
 * a file again.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Page as ConverterUI } from "@/tools/ide/views/assembly-converter/Page";
import { useConverterStore } from "@/tools/ide/store/converter-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

const Z80 = "START:  LD      A,(HL)\n        INC     HL\n        JP      START\n";
const store = () => useConverterStore.getState();
const picker = () => document.querySelector("input[type='file']") as HTMLInputElement;
const errors = () => useToastStore.getState().toasts.filter((toast) => toast.type === "error").map((toast) => toast.message);

beforeEach(() => {
  downloads.length = 0;
  useToastStore.setState({ toasts: [] });
  act(() => useConverterStore.setState({ inputSource: "", outputSource: "", fromCpu: "z80", fromVariant: "z80-zilog", toCpu: "z80", toVariant: "z80-modern", error: null, errors: [] }));
});

describe("Open", () => {
  it("puts a file's text in the source pane, and says what syntax it looks like", async () => {
    render(<ConverterUI />);
    expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("title", "Open a source file from this device");

    fireEvent.change(picker(), { target: { files: [new File([Z80.replace(/\n/g, "\r\n")], "loop.asm")] } });

    // Its lines, however they ended.
    await waitFor(() => expect(store().inputSource).toBe(Z80));
    expect((screen.getAllByRole("textbox")[0] as HTMLTextAreaElement).value).toBe(Z80);
    // Detected, as pasted text is.
    expect(store().autoDetectedCpu).toBe("z80");
  });

  it("does not take a file that is not text, and says so", async () => {
    render(<ConverterUI />);
    act(() => store().setInputSource("; kept"));

    fireEvent.change(picker(), { target: { files: [new File([new Uint8Array([0x3e, 0x00, 0xc9])], "game.bin")] } });

    await waitFor(() => expect(errors()).toEqual(['"game.bin" is not a text file, so it is not opened as a program.']));
    expect(store().inputSource).toBe("; kept");
  });

  it("opens the same file again: the picker forgets what it last gave", async () => {
    render(<ConverterUI />);
    const input = picker();
    Object.defineProperty(input, "value", { value: "C:\\fakepath\\loop.asm", writable: true });

    fireEvent.change(input, { target: { files: [new File([Z80], "loop.asm")] } });

    await waitFor(() => expect(store().inputSource).toBe(Z80));
    expect(input.value).toBe("");
  });
});

describe("Download", () => {
  it("saves the converted output as a file named for the syntax it is in", async () => {
    render(<ConverterUI />);
    act(() => {
      useConverterStore.setState({ inputSource: Z80, toCpu: "i8080", toVariant: "i8080-intel" });
      store().doConvert();
    });

    fireEvent.click(screen.getByRole("button", { name: "Download" }));

    expect(downloads.map((download) => download.name)).toEqual(["converted-i8080-intel.asm"]);
    expect(await downloads[0]!.blob.text()).toBe(store().outputSource);
    expect(store().outputSource).toContain("MOV A,M");
  });

  it("is not offered while there is no output to save", () => {
    render(<ConverterUI />);

    expect(screen.getByRole("button", { name: "Download" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
  });
});
