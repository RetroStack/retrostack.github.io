/**
 * Downloading the built program from the page.
 *
 * It could be had by a key alone, Ctrl+Shift+E, and as bytes alone. The
 * Output panel says a build succeeded and how many bytes it made; the
 * download is offered there, as the machine's own kind of file or another.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen, within } from "@testing-library/react";
import ProblemsPanel from "@/tools/ide/components/ui/ProblemsPanel";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import type { AssemblerResult } from "@/tools/ide/lib/types/assembler";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

const initialEditor = useEditorStore.getState();
const binary = new Uint8Array([0xc3, 0x00, 0x70]);
const BUILT = { success: true, binary, origin: 0x7000, segments: [{ address: 0x7000, bytes: binary }], symbols: new Map(), errors: [] } as unknown as AssemblerResult;
const saved = async () => Promise.all(downloads.map(async ({ name, blob }) => ({ name, bytes: [...new Uint8Array(await blob.arrayBuffer())] })));
const downloadButton = () => screen.getByRole("button", { name: "Download Binary" });

beforeEach(() => {
  downloads.length = 0;
  useEditorStore.setState({ machineId: "trs80-model1", editorMode: "assembly", assemblyResult: BUILT, errors: [], programFormat: "cmd" });
});

afterEach(() => useEditorStore.setState(initialEditor, true));

describe("the Output panel's binary download", () => {
  it("is offered once a build has succeeded, and names the machine's own kind of file", () => {
    render(<ProblemsPanel />);

    expect(downloadButton()).toHaveTextContent(".CMD.BIN");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("lists the kinds of file, the machine's own first and marked as such", () => {
    render(<ProblemsPanel />);

    fireEvent.click(downloadButton());

    const items = within(screen.getByRole("menu", { name: "Download the binary as" })).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "TRS-80 CMD (.cmd.bin)This machine's own",
      "Raw Binary (.bin)",
      "Commodore PRG (.prg)",
      "Intel HEX (.hex)",
      "Motorola S19 (.s19)",
    ]);
  });

  it("downloads the kind chosen, under the machine's name, and closes", async () => {
    render(<ProblemsPanel />);
    fireEvent.click(downloadButton());

    fireEvent.click(screen.getByRole("menuitem", { name: /TRS-80 CMD/ }));

    // Not .cmd: Windows runs a file of that name as a script.
    expect(await saved()).toEqual([{ name: "trs80-model1.cmd.bin", bytes: [0x01, 0x05, 0x00, 0x70, 0xc3, 0x00, 0x70, 0x02, 0x02, 0x00, 0x70] }]);
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(downloadButton());
    fireEvent.click(screen.getByRole("menuitem", { name: /Commodore PRG/ }));
    expect((await saved())[1]).toEqual({ name: "trs80-model1.prg", bytes: [0x00, 0x70, 0xc3, 0x00, 0x70] });
  });

  it("names the bytes alone on a machine with no file of its own", () => {
    useEditorStore.setState({ machineId: "kim1", programFormat: "bin" });
    render(<ProblemsPanel />);

    expect(downloadButton()).toHaveTextContent(".BIN");
    fireEvent.click(downloadButton());
    expect(screen.getAllByRole("menuitem")[0]).toHaveTextContent("Raw Binary (.bin)This machine's own");
  });

  it("is not offered before a build, after one that failed, or for a BASIC program, which has no binary", () => {
    useEditorStore.setState({ assemblyResult: null });
    const none = render(<ProblemsPanel />);
    expect(screen.queryByRole("button", { name: "Download Binary" })).toBeNull();
    none.unmount();

    useEditorStore.setState({ assemblyResult: { ...BUILT, success: false } });
    const failed = render(<ProblemsPanel />);
    expect(screen.queryByRole("button", { name: "Download Binary" })).toBeNull();
    failed.unmount();

    useEditorStore.setState({ assemblyResult: BUILT, editorMode: "basic" });
    render(<ProblemsPanel />);
    expect(screen.queryByRole("button", { name: "Download Binary" })).toBeNull();
  });
});
