import { screen } from "@testing-library/react";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { triggerDownload } from "@/core/lib/download";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import { GAL_SPECS } from "@/tools/gal/lib/agent/specs";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { Page } from "@/tools/gal/views/Page";

/**
 * The GAL Assembler's agent tools, run against the real page. As in the
 * page's own suite, the Monaco editor is a textarea, so what a tool wrote is
 * what the editor holds.
 */

jest.mock("@/tools/gal/components/Editor/CodeEditor", () => ({
  CodeEditor: ({ value, onChange }: { value: string; onChange: (next: string) => void }) => (
    <textarea aria-label="Source" value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));

jest.mock("@/core/lib/download", () => ({ triggerDownload: jest.fn() }));

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

beforeEach(() => {
  window.localStorage.clear();
  jest.mocked(triggerDownload).mockClear();
});

const editor = () => (screen.getByLabelText("Source") as HTMLTextAreaElement).value;
const [gates, second, third] = EXAMPLES;
const BROKEN = "GAL16V8\nBroken\n\nA B C D E F G H I GND\nJ K L M N O P Q R VCC\n\nQ = A * NOPE\n\nDESCRIPTION:\n";
const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

runAgentContracts({
  surface: "/tools/gal",
  specs: GAL_SPECS,
  render: () => <Page />,
  snapshot: () => editor(),
  cases: {
    gal_get_source: [
      {
        name: "reads the source the page opened with",
        input: {},
        assert: (result) => expect(result).toEqual({ ok: true, result: { text: gates.code, offset: 0, total: gates.code.length, nextOffset: null } }),
      },
      {
        name: "pages a long source",
        input: { limit: 50 },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { text: gates.code.slice(0, 50), nextOffset: 50 } }),
      },
    ],
    gal_set_source: [
      {
        name: "puts the text in the editor and returns its compile",
        input: { text: second.code },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { success: true, galType: second.galType } });
          expect(editor()).toBe(second.code);
          expect(screen.getByText("Compiled")).toBeInTheDocument();
        },
      },
      {
        name: "returns each error with its line for a source that does not compile",
        input: { text: BROKEN },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { success: false, errors: [{ line: expect.any(Number) }] } });
          expect(screen.getByText(/error\(s\)/)).toBeInTheDocument();
        },
      },
    ],
    gal_open_file: [
      {
        name: "opens a .pld given as base64",
        input: { file: { name: "second.pld", base64: base64(second.code) } },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "second.pld", success: true, galType: second.galType } });
          expect(editor()).toBe(second.code);
        },
      },
      {
        name: "opens a .pld from Files, under its own name",
        input: { file: { path: "/PLD/gates.pld" } },
        arrange: async () => {
          const fs = await createMemoryFileSystem();
          await fs.writeFile("/PLD/gates.pld", { encoding: "text", data: third.code }, { createParents: true });
          setFileSystem(fs);
        },
        assert: (result) => {
          setFileSystem(null);
          expect(result).toMatchObject({ ok: true, result: { name: "gates.pld", success: true, galType: third.galType } });
          expect(editor()).toBe(third.code);
        },
      },
    ],
    gal_load_example: [
      {
        name: "loads the named example and compiles it",
        input: { name: third.name },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { success: true, galType: third.galType } });
          expect(editor()).toBe(third.code);
        },
      },
    ],
    gal_get_output: [
      {
        name: "summarises the compile of the source on screen",
        input: { part: "summary" },
        assert: (result) => expect(result).toEqual({
          ok: true,
          result: { success: true, galType: "GAL16V8", mode: "MODE1", fuseChecksum: "2152", fileChecksum: "55EE", outputs: 4 },
        }),
      },
      {
        name: "gives each output's equation",
        input: { part: "olmcs" },
        assert: (result) => {
          const olmcs = (result.ok ? result.result : []) as { name: string; equation: string | null }[];
          expect(olmcs.find((olmc) => olmc.name === "W")?.equation).toBe("W = C * B * A");
        },
      },
      {
        name: "refuses all but the summary while the source does not compile",
        input: { part: "pins" },
        arrange: async ({ call }) => {
          await call("gal_set_source", { text: BROKEN });
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    gal_export_jedec: [
      {
        name: "returns the JEDEC text, named after the device, without saving it",
        input: {},
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "gal16v8.jed", downloaded: false, offset: 0, nextOffset: null } });
          expect(result.ok && (result.result as { text: string }).text).toContain("*C2152");
          expect(triggerDownload).not.toHaveBeenCalled();
        },
      },
      {
        name: "saves the .jed file when asked",
        input: { download: true },
        assert: async (result) => {
          expect(result).toMatchObject({ ok: true, result: { downloaded: true } });
          const [blob, name] = jest.mocked(triggerDownload).mock.calls[0];
          expect(name).toBe("gal16v8.jed");
          expect(await blob.text()).toContain("*C2152");
        },
      },
      {
        name: "refuses while the source does not compile",
        input: {},
        arrange: async ({ call }) => {
          await call("gal_set_source", { text: BROKEN });
        },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    gal_set_view: [
      {
        name: "shows the tab asked for",
        input: { tab: "pin" },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { tab: "pin" } });
          expect(screen.getByRole("tab", { name: "Pin Table" })).toHaveAttribute("aria-selected", "true");
        },
      },
      {
        name: "opens the internals view and zooms it",
        input: { zoom: "in" },
        arrange: async ({ call }) => {
          await call("gal_set_view", { zoom: "reset" });
        },
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { tab: "internals" } });
          expect(result.ok && (result.result as { zoom: number }).zoom).toBeCloseTo(0.75);
          expect(screen.getByRole("tab", { name: "Internals" })).toHaveAttribute("aria-selected", "true");
        },
      },
      {
        name: "refuses a zoom with another tab",
        input: { tab: "jedec", zoom: "in" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
  },
});
