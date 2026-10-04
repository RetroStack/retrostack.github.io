/**
 * The Disk Converter's agent tools, run against the real page and store.
 */
import "./setup";
import { screen } from "@testing-library/react";
import { runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { DISK_SPECS } from "@/tools/ide/lib/agent/disk/specs";
import { detectAndParse } from "@/tools/ide/lib/disk-converter/convert";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";
import { Page } from "@/tools/ide/views/disk-converter/Page";

const downloads: { blob: Blob; name: string }[] = [];
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, name: string) => downloads.push({ blob, name }),
}));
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
          expect(result).toMatchObject({ ok: true, result: { name: "games.jv3", downloaded: false } });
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
