/**
 * The Character ROM Editor importers' agent tools, run against the real
 * importer pages and parsers. Storage is a store that keeps what it is given.
 */
const push = jest.fn();
let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/import",
}));

const saved: CharacterSet[] = [];
const library = {
  characterSets: [],
  loading: false,
  error: null,
  save: async (set: CharacterSet) => {
    saved.push(set);
    return `stored-${saved.length}`;
  },
};
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({ useCharacterLibrary: () => library }));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
}));

import type { AgentResult } from "@/core/agent/lib/registry";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { binaryToBase64 } from "@/core/lib/rom/codec";
import { setCharacterEditorNavData } from "@/core/lib/rom/handoff";
import {
  IMPORT_BINARY_SPECS,
  IMPORT_TEXT_SPECS,
} from "@/tools/character-editor/lib/agent/specs";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { Page as BinaryPage } from "@/tools/character-editor/views/import/binary/Page";
import { Page as TextPage } from "@/tools/character-editor/views/import/text/Page";

jest.setTimeout(30_000);

const A = [0x18, 0x24, 0x42, 0x7e, 0x42, 0x42, 0x42, 0x00];
const A_ROWS = ["...##...", "..#..#..", ".#....#.", ".######.", ".#....#.", ".#....#.", ".#....#.", "........"];
/** Two 8×8 characters: an A, then a full block. */
const ROM = new Uint8Array([...A, ...new Array(8).fill(0xff)]);
const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

beforeAll(() => {
  // jsdom has none; the pages only need it to exist.
  global.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  installCanvas2D();
  saved.length = 0;
  searchParams = new URLSearchParams();
  push.mockReset();
  sessionStorage.clear();
});

afterEach(uninstallCanvas2D);

const result = <T,>(outcome: AgentResult) => (outcome.ok ? outcome.result : undefined) as T;
const last = () => saved[saved.length - 1]!;
const withTool = (page: React.ReactNode) => <ToolProvider config={characterEditorConfig}>{page}</ToolProvider>;
const goToHub = {
  name: "goes back to the import hub",
  input: { page: "import" as const },
  assert: (outcome: AgentResult) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/import/" } }),
};

runAgentContracts({
  surface: "/tools/character-rom-editor/import/binary",
  specs: IMPORT_BINARY_SPECS,
  render: () => withTool(<BinaryPage />),
  snapshot: () => saved.length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_binary: [
      {
        name: "imports a ROM dump named after its file, and opens the id the library stored it under",
        input: { file: { name: "font.rom", base64: base64(ROM) }, manufacturer: "Acme" },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: true,
            result: { id: "stored-1", name: "font", characters: 2, width: 8, height: 8, bytes: 16, navigatingTo: "/tools/character-rom-editor/edit?id=stored-1" },
          });
          expect(last().metadata).toMatchObject({ name: "font", origin: "binary", manufacturer: "Acme", source: "yourself" });
          expect(last().characters[1]!.pixels.every((row) => row.every(Boolean))).toBe(true);
        },
      },
      {
        name: "previews the glyphs as rows without saving",
        input: { file: { name: "font.rom", base64: base64(ROM) }, preview: true, glyphLimit: 1 },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { name: "font", characters: 2, width: 8, height: 8, bytes: 16, glyphs: [{ index: 0, rows: A_ROWS }] } });
          expect(saved).toHaveLength(0);
        },
      },
      {
        name: "reads the bits least significant first when asked, as the Bit Direction setting does",
        input: { file: { name: "font.rom", base64: base64(ROM) }, bitDirection: "lsb", preview: true, glyphLimit: 1 },
        assert: (outcome) => expect(result<{ glyphs: { rows: string[] }[] }>(outcome).glyphs[0]!.rows[1]).toBe("..#..#.."),
      },
      {
        name: "saves to the library without opening it, as Save to Library does",
        input: { file: { name: "font.rom", base64: base64(ROM) }, name: "Mine", open: false },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { id: "stored-1", name: "Mine", navigatingTo: "/tools/character-rom-editor" } }),
      },
      {
        name: "asks for something to import when nothing was sent here",
        input: { preview: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("Binary ROM Editor") } }),
      },
      {
        name: "refuses a file and an example together",
        input: { file: { name: "font.rom", base64: base64(ROM) }, example: "Cyber" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    charrom_go_to: [goToHub],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import/binary",
  specs: IMPORT_BINARY_SPECS,
  render: () => {
    // The Binary ROM Editor sends 8×16 characters here.
    searchParams = new URLSearchParams("source=binary-editor");
    setCharacterEditorNavData({ data: binaryToBase64(ROM), fileName: "region.bin", width: 8, height: 16, sourceOffset: 0, sourceEndOffset: 16 });
    return withTool(<BinaryPage />);
  },
  snapshot: () => saved.length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_binary: [
      {
        name: "imports the bytes the Binary ROM Editor sent, at the size it detected",
        input: {},
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "region.bin", characters: 1, width: 8, height: 16 } });
          expect(last().metadata.origin).toBe("binary");
        },
      },
    ],
    charrom_go_to: [goToHub],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import/text",
  specs: IMPORT_TEXT_SPECS,
  render: () => withTool(<TextPage />),
  snapshot: () => saved.length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_text: [
      {
        name: "imports byte values pasted from code, under the page's default name",
        input: { text: "const char a[] = { 0x18, 0x24, 0x42, 0x7E, 0x42, 0x42, 0x42, 0x00 };" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { id: "stored-1", name: "Imported Character Set", characters: 1, detectedFormat: "hex", navigatingTo: "/tools/character-rom-editor/edit?id=stored-1" } });
          expect(last().metadata.origin).toBe("text");
        },
      },
      {
        name: "previews assembly bytes at another size",
        input: { text: "db $18,$24,$42,$7E", width: 8, height: 4, preview: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { characters: 1, height: 4, glyphs: [{ rows: A_ROWS.slice(0, 4) }] } }),
      },
      {
        name: "says why text without byte values cannot be imported",
        input: { text: "hello" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(saved).toHaveLength(0);
        },
      },
    ],
    charrom_go_to: [goToHub],
  },
});
