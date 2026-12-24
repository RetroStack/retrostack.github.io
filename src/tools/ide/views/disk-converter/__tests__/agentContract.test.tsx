/**
 * The Disk Converter's agent tools, run against the real page and store.
 */
import "@/tools/ide/testing/dom-setup";
import { screen } from "@testing-library/react";
import { runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { DISK_SPECS } from "@/tools/ide/lib/agent/disk/specs";
import { detectAndParse } from "@/tools/ide/lib/disk-converter/convert";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";
import { Page } from "@/tools/ide/views/disk-converter/Page";
import { jv3Image, sectorsOf } from "@/tools/ide/testing/disk-fixtures";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

beforeEach(() => {
  downloads.length = 0;
});

/** A two-track JV1 image whose sectors carry their own index: 5,120 bytes. */
function jv1(): string {
  const data = new Uint8Array(2 * 10 * 256);
  for (let i = 0; i < 20; i += 1) data.fill(i + 1, i * 256, (i + 1) * 256);
  return Buffer.from(data).toString("base64");
}

const open = async ({ call }: AgentContractContext) => {
  await call("disk_open_file", { file: { name: "games.jv1", base64: jv1() } });
};

const PROSE = Buffer.from("this is prose, not a disk image at all").toString("base64");

/** Two tracks of eighteen double-density sectors: a disk neither a JV1 nor the DMK written here can hold. */
const DOUBLE = Buffer.from(jv3Image(sectorsOf(2, 18, { doubleDensity: true }))).toString("base64");
/** A plain disk with a second side, which no conversion carries across. */
const TWO_SIDED = Buffer.from(jv3Image([...sectorsOf(2, 10), ...sectorsOf(2, 10, { side: 1 })])).toString("base64");
const SIDE_1_LEFT_OUT = "Side 1 (20 sectors): left out. Only side 0 is converted.";

runAgentContracts({
  surface: "/tools/disk-converter",
  specs: DISK_SPECS,
  render: () => <Page />,
  snapshot: () => ({ ...useDiskConverterStore.getState() }),
  cases: {
    disk_open_file: [
      {
        name: "opens a JV1 image and the page shows its format and geometry",
        input: { file: { name: "games.jv1", base64: jv1() } },
        assert: (result) => {
          expect(result).toMatchObject({
            ok: true,
            result: { size: 5120, format: { id: "jv1" }, geometry: { tracks: 2, sectorsPerTrack: 10 }, convertsTo: ["jv3", "dmk"] },
          });
          expect(screen.getByText("games.jv1")).toBeInTheDocument();
          expect(screen.getByRole("button", { name: /JV3/ })).toBeInTheDocument();
        },
      },
      {
        name: "says what each conversion would lose, as the page does beside its buttons",
        input: { file: { name: "two-sided.jv3", base64: TWO_SIDED } },
        assert: (result) => {
          expect(result).toMatchObject({
            ok: true,
            result: {
              convertsTo: ["jv1", "dmk"],
              conversions: [
                { to: "jv1", refused: null, losses: [SIDE_1_LEFT_OUT] },
                { to: "dmk", refused: null, losses: [SIDE_1_LEFT_OUT] },
              ],
            },
          });
          expect(screen.getAllByText(SIDE_1_LEFT_OUT)).toHaveLength(2);
        },
      },
      {
        name: "does not list a format the disk cannot be written in, and says why not",
        input: { file: { name: "double.jv3", base64: DOUBLE } },
        assert: (result) => {
          expect(result).toMatchObject({
            ok: true,
            result: {
              // Eighteen double-density sectors a track: a DMK holds them, a JV1 cannot.
              convertsTo: ["dmk"],
              conversions: [
                { to: "jv1", refused: expect.stringContaining("This disk has 18 sectors a track."), losses: [] },
                { to: "dmk", refused: null, losses: [] },
              ],
            },
          });
          expect(screen.getByRole("button", { name: /JV1/ })).toBeDisabled();
          expect(screen.getByRole("button", { name: /DMK/ })).toBeEnabled();
        },
      },
      {
        name: "says why a file is not a disk image, as the page does",
        input: { file: { name: "prose.jv1", base64: PROSE } },
        assert: (result) => {
          expect(result).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          const { parseError } = useDiskConverterStore.getState();
          expect(parseError).toMatch(/.+/);
          expect(screen.getByText(parseError!)).toBeInTheDocument();
          expect(screen.queryByRole("button", { name: /JV3/ })).not.toBeInTheDocument();
        },
      },
    ],
    disk_get_image: [
      {
        name: "reads what the info panel shows, and the formats",
        input: {},
        arrange: open,
        assert: (result) =>
          expect(result).toMatchObject({
            ok: true,
            result: {
              open: true,
              name: "games.jv1",
              format: { id: "jv1", name: "JV1 (simple)" },
              geometry: { tracks: 2, sectorsPerTrack: 10 },
              error: null,
              formats: [{ id: "jv1" }, { id: "jv3" }, { id: "dmk" }],
            },
          }),
      },
      {
        name: "says when no image is open",
        input: {},
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { open: false, name: null, format: null, convertsTo: [] } }),
      },
    ],
    disk_convert_image: [
      {
        name: "returns the image as JV3 inline, with the sectors intact, without a download",
        input: { to: "jv3" },
        arrange: open,
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "games.jv3", downloaded: false, losses: [] } });
          const bytes = new Uint8Array(Buffer.from((result.ok ? (result.result as { base64: string }) : { base64: "" }).base64, "base64"));
          const parsed = detectAndParse(bytes, "games.jv3");
          if ("error" in parsed) throw new Error(parsed.error);
          expect(parsed.formatId).toBe("jv3");
          expect(parsed.disk.readSector(1, 0)?.[0]).toBe(11);
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "saves the converted file through the browser's download, as the buttons do",
        input: { to: "dmk", download: true },
        arrange: open,
        assert: (result) => {
          expect(result).toMatchObject({ ok: true, result: { name: "games.dmk", downloaded: true } });
          expect(downloads.map((download) => download.name)).toEqual(["games.dmk"]);
        },
      },
      {
        name: "returns what the conversion left behind with the file",
        input: { to: "dmk" },
        arrange: async ({ call }) => {
          await call("disk_open_file", { file: { name: "two-sided.jv3", base64: TWO_SIDED } });
        },
        assert: (result) => expect(result).toMatchObject({ ok: true, result: { name: "two-sided.dmk", losses: [SIDE_1_LEFT_OUT] } }),
      },
      {
        name: "refuses a format the disk cannot be written in, with the reason the page gives",
        input: { to: "jv1", download: true },
        arrange: async ({ call }) => {
          await call("disk_open_file", { file: { name: "double.jv3", base64: DOUBLE } });
        },
        assert: (result) => {
          expect(result).toMatchObject({
            ok: false,
            error: { code: "conflict", message: expect.stringContaining("JV1 holds 10 sectors of 256 bytes on every track and nothing else. This disk has 18 sectors a track.") },
          });
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "refuses the image's own format, for which the page has no button",
        input: { to: "jv1" },
        arrange: open,
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("jv3 or dmk") } }),
      },
      {
        name: "refuses when no image is open",
        input: { to: "jv3" },
        assert: (result) => expect(result).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    disk_clear_image: [
      {
        name: "closes the image, as Clear does",
        input: {},
        arrange: open,
        assert: (result) => {
          expect(result).toEqual({ ok: true, result: { open: false } });
          expect(useDiskConverterStore.getState().inputFileName).toBeNull();
          expect(screen.queryByText("games.jv1")).not.toBeInTheDocument();
        },
      },
    ],
  },
});
