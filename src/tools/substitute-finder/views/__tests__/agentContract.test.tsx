/**
 * The Substitution Finder's agent tools, run against the real page and the
 * real footprint table.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { screen } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { FINDER_SPECS } from "@/tools/substitute-finder/lib/agent/specs";
import type { FootprintRow } from "@/tools/substitute-finder/lib/load";
import { Page } from "@/tools/substitute-finder/views/Page";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
// The page reads the part a link names from the address; here it is opened with none.
jest.mock("next/navigation", () => {
  const none = new URLSearchParams();
  return { useSearchParams: () => none };
});
jest.mock("@/tools/substitute-finder/lib/load", () => {
  const actual = jest.requireActual<typeof import("@/tools/substitute-finder/lib/load")>("@/tools/substitute-finder/lib/load");
  return { ...actual, loadFootprints: () => Promise.resolve(ROWS) };
});

const ROWS = JSON.parse(readFileSync(path.join(process.cwd(), "public/data/corpus/footprints.json"), "utf8")) as FootprintRow[];

type Summary = { socket: { part: string; pins: number } | null; total: number; byOutcome: { outcome: string; parts: string[] }[] };
const data = <T,>(outcome: AgentResult) => (outcome.ok ? outcome.result : undefined) as T;
const summary = (outcome: AgentResult) => data<Summary>(outcome);

runAgentContracts({
  surface: "/tools/substitute-finder",
  specs: FINDER_SPECS,
  render: () => <Page />,
  snapshot: () => document.body.textContent,
  cases: {
    finder_search_parts: [
      {
        name: "types the part into the search box and returns the matches, the exact one first",
        input: { query: "2764" },
        assert: (outcome) => {
          const { matches } = data<{ matches: { part: string; pins: number }[] }>(outcome);
          expect(matches[0]).toMatchObject({ part: "2764", pins: 28 });
          expect(data<{ found: number }>(outcome).found).toBe(matches.length);
          expect(matches.map((match) => match.part)).toContain("2764A");
          expect((screen.getByRole("searchbox", { name: "Which part is in the board?" }) as HTMLInputElement).value).toBe("2764");
          expect(screen.getByText("2764A", { exact: true })).toBeInTheDocument();
        },
      },
      {
        // The box lists 25. A search that matches more says how many, so that it can be narrowed.
        name: "says how many parts match when more do than it returns",
        input: { query: "74LS" },
        assert: (outcome) => {
          const { matches, found } = data<{ matches: unknown[]; found: number }>(outcome);
          expect(matches).toHaveLength(25);
          expect(found).toBeGreaterThan(25);
          expect(screen.getByText(`25 of ${found} matches shown. Keep typing to narrow them down.`)).toBeInTheDocument();
        },
      },
    ],
    finder_choose_part: [
      {
        name: "puts a 2764 in the socket and lists what fits it, drop-ins first",
        input: { part: "2764" },
        assert: (outcome) => {
          const { socket, total, byOutcome } = summary(outcome);
          expect(socket).toMatchObject({ part: "2764", pins: 28 });
          expect(total).toBe(29);
          // All of them listed: as many found as there are.
          expect(data<{ found: number }>(outcome).found).toBe(29);
          expect(byOutcome[0]).toEqual({ outcome: "Drop-in", parts: expect.arrayContaining(["TS27C64"]) });
          expect(screen.getByText("29 parts could stand in")).toBeInTheDocument();
        },
      },
      {
        name: "asks which package, for a part that comes in several",
        input: { part: "6506" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("DIP-28, DIP-40") } }),
      },
      {
        name: "takes the package by its pin count",
        input: { part: "6506", pins: 40 },
        assert: (outcome) => expect(summary(outcome).socket).toMatchObject({ part: "6506", pins: 40 }),
      },
      {
        name: "names close parts for one that is not in the corpus",
        input: { part: "2764Q" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found", message: expect.stringContaining("2764") } }),
      },
    ],
    finder_set_options: [
      {
        name: "also lists parts that do a different job, as the toggle does",
        input: { differentFunction: true },
        arrange: async ({ call }) => {
          await call("finder_choose_part", { part: "2764" });
        },
        assert: (outcome) => {
          // Sixty are listed, of more that fit: the tool says both, as the page does.
          expect(summary(outcome)).toMatchObject({ total: 60 });
          expect(data<{ found: number }>(outcome).found).toBeGreaterThan(60);
          expect(screen.getByText(new RegExp(`^${data<{ found: number }>(outcome).found} parts could stand in · the best 60 shown$`))).toBeInTheDocument();
          expect(screen.getByRole("switch", { name: "Also show parts that fit but do a different job" })).toBeChecked();
        },
      },
      {
        name: "refuses before a part is chosen, as the page shows no toggle then",
        input: { differentFunction: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    finder_get_substitutes: [
      {
        name: "reads each card's detail: a bigger EPROM's line-up, and the address line to tie to ground",
        input: { offset: 0, limit: 60 },
        arrange: async ({ call }) => {
          await call("finder_choose_part", { part: "2764" });
        },
        assert: (outcome) => {
          const { socket, substitutes, total, nextOffset } = data<{
            socket: { pinNames: string[] };
            substitutes: { part: string; outcome: string; lineUp: unknown; tieOffs: { pin: number; to: string }[] }[];
            total: number;
            nextOffset: number | null;
          }>(outcome);
          expect(socket.pinNames).toHaveLength(28);
          expect(substitutes).toHaveLength(total);
          expect(nextOffset).toBeNull();
          expect(substitutes.find((fit) => fit.part === "27C256")).toMatchObject({ outcome: "Needs cuts", tieOffs: [{ pin: 26, to: "GND" }] });
        },
      },
      {
        // The cards say how far each pinout can be believed; an agent was told the cuts and not that.
        name: "says how far each pinout can be believed, the socket's and every substitute's, and where the sheets are",
        input: { offset: 0, limit: 60 },
        arrange: async ({ call }) => {
          // The warning comes with the choice too, not only with the list.
          expect(await call("finder_choose_part", { part: "2764" })).toMatchObject({ ok: true, result: { socket: { part: "2764", tier: "unanimous" } } });
        },
        assert: (outcome) => {
          const { socket, substitutes } = data<{
            socket: Record<string, unknown>;
            substitutes: { part: string; tier: string; tierNote: string; datasheets: string }[];
          }>(outcome);
          expect(socket).toMatchObject({
            tier: "unanimous",
            tierNote: "Two or more vendors read this pinout the same way.",
            datasheets: "/resources/datasheets?part=2764",
          });
          expect(substitutes.find((fit) => fit.part === "TS27C64")).toMatchObject({
            tier: "single",
            tierNote: "One datasheet. Nothing corroborates it.",
            datasheets: "/resources/datasheets?part=TS27C64",
          });
          expect(substitutes.filter((fit) => !["unanimous", "single", "contested", "split"].includes(fit.tier) || !fit.tierNote)).toEqual([]);
        },
      },
      {
        // A card says "Different job" on a part that only fits; the tool says the same of it.
        name: "says which substitutes do the same job, the ones that do first",
        input: { offset: 0, limit: 60 },
        arrange: async ({ call }) => {
          await call("finder_choose_part", { part: "74LS00" });
          await call("finder_set_options", { differentFunction: true });
        },
        assert: (outcome) => {
          const { substitutes } = data<{ substitutes: { part: string; sameFunction: boolean }[] }>(outcome);
          const jobs = substitutes.map((fit) => fit.sameFunction);
          // An AND gate that fits a NAND's socket, and a NAND the list's limit used to cut off.
          expect(substitutes.find((fit) => fit.part === "7408")).toMatchObject({ sameFunction: false });
          expect(substitutes.find((fit) => fit.part === "DN74LS00")).toMatchObject({ sameFunction: true });
          expect(jobs).toContain(true);
          expect(jobs).toEqual([...jobs].sort((a, b) => Number(b) - Number(a)));
        },
      },
      {
        name: "pages through the substitutes",
        input: { offset: 10, limit: 5 },
        arrange: async ({ call }) => {
          await call("finder_choose_part", { part: "2764" });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { offset: 10, nextOffset: 15, substitutes: expect.any(Array) } }),
      },
    ],
  },
});
