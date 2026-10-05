/**
 * The Compare page's agent tools, run against the real page and its real
 * comparison.
 */
const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
}));

jest.mock("@/layout/ToolLayout", () => ({
  ToolLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  ToolContent: ({ children, rightSidebar }: { children: React.ReactNode; rightSidebar?: React.ReactNode }) => (
    <div>
      {children}
      {rightSidebar}
    </div>
  ),
}));

import { screen } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { COMPARE_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { Page } from "@/tools/binary-editor/views/compare/Page";

jest.setTimeout(30_000);

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true, writable: true });
});

beforeEach(() => push.mockReset());

const file = (name: string, bytes: number[]) => ({ name, base64: Buffer.from(bytes).toString("base64") });
/** Two 8-byte files differing at offsets 1-2 and 6, and the modified one a byte longer. */
const ORIGINAL = file("old.bin", [0, 1, 2, 3, 4, 5, 6, 7]);
const MODIFIED = file("new.bin", [0, 9, 9, 3, 4, 5, 8, 7, 1]);

const comparing = async ({ call }: AgentContractContext) => {
  expect(await call("binrom_compare_files", { original: ORIGINAL, modified: MODIFIED })).toMatchObject({ ok: true });
};
const result = <T,>(outcome: AgentResult) => (outcome.ok ? outcome.result : undefined) as T;

runAgentContracts({
  surface: "/tools/binary-rom-editor/compare",
  specs: COMPARE_SPECS,
  render: () => <Page />,
  snapshot: () => null,
  callTimeoutMs: 20_000,
  cases: {
    binrom_compare_files: [
      {
        name: "compares the two files, starting at the first difference, and the page shows the summary",
        input: { original: ORIGINAL, modified: MODIFIED },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({
            ok: true,
            result: {
              original: { name: "old.bin", size: 8 },
              modified: { name: "new.bin", size: 9 },
              summary: "3 modified, 1 added (3 regions)",
              stats: { modifiedBytes: 3, addedBytes: 1, removedBytes: 0 },
              offset: 1,
              region: 0,
              regions: 3,
            },
          });
          expect(await screen.findByText("3 modified, 1 added (3 regions)")).toBeInTheDocument();
        },
      },
      {
        name: "loads one file and waits for the other, as one drop zone does",
        input: { original: ORIGINAL },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { original: { name: "old.bin", size: 8 }, modified: null } });
          expect(screen.getByText("Drop modified file")).toBeInTheDocument();
        },
      },
      {
        name: "swaps the files, and the extra byte becomes a removal",
        input: { swap: true },
        arrange: comparing,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { original: { name: "new.bin" }, stats: { addedBytes: 0, removedBytes: 1 } } }),
      },
      {
        name: "clears both files",
        input: { clear: true },
        arrange: comparing,
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { original: null, modified: null } });
          expect(screen.getByText("Drop original file")).toBeInTheDocument();
        },
      },
      {
        name: "refuses clear with anything else",
        input: { clear: true, swap: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    binrom_get_differences: [
      {
        name: "lists each region with both sides' bytes",
        input: {},
        arrange: comparing,
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: true,
            result: {
              total: 3,
              offset: 0,
              regions: [
                { index: 0, type: "modified", start: 1, end: 2, length: 2, original: "01 02", modified: "09 09" },
                { index: 1, type: "modified", start: 6, end: 6, length: 1, original: "06", modified: "08" },
                { index: 2, type: "added", start: 8, end: 8, length: 1, original: "", modified: "01" },
              ],
            },
          }),
      },
      {
        name: "says to load the files first",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("binrom_compare_files") } }),
      },
    ],
    binrom_set_compare_view: [
      {
        name: "steps to the next difference, as F7 does",
        input: { step: "next" },
        arrange: comparing,
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { offset: 6, region: 1, regions: 3, regionType: "modified" } }),
      },
      {
        name: "goes back from the first difference to the last, as Shift+F7 does",
        input: { step: "previous" },
        arrange: comparing,
        assert: (outcome) => expect(result<{ region: number; regionType: string }>(outcome)).toMatchObject({ offset: 8, region: 2, regionType: "added" }),
      },
      {
        name: "focuses a byte, as a click does; between differences the navigator keeps the one before",
        input: { offset: 4 },
        arrange: comparing,
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { offset: 4, region: 0, regions: 3 } }),
      },
      {
        name: "refuses a region past the last",
        input: { region: 3 },
        arrange: comparing,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "refuses more than one way to move",
        input: { step: "next", offset: 0 },
        arrange: comparing,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    binrom_go_to: [
      {
        name: "goes to the library",
        input: { page: "library" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/" } }),
      },
    ],
  },
});
