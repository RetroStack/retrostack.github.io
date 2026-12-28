/**
 * Saving what a tape decoded to.
 *
 * The Hex Dump tab showed the decoded bytes and offered nothing to do with
 * them: the converter wrote WAV and CSW, and a recording of a TRS-80 tape
 * could not be made into the .cas an emulator loads.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { getEncodingAdapter } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { transitionsToWav } from "@/tools/ide/lib/tape-converter/convert";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { Page } from "@/tools/ide/views/tape-converter/Page";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
// jsdom draws no canvas; the waveform is a picture, and nothing here reads it.
jest.mock("@/tools/ide/views/tape-converter/components/WaveformPreview", () => ({ __esModule: true, default: () => null }));

const DATA = [0x55, 0x54, 0x45, 0x53, 0x54, 0x20, 0x20, 0x3c, 0x02, 0x00, 0x70, 0xc9, 0x00, 0x39];
const CAS = new Uint8Array([...new Array<number>(255).fill(0x00), 0xa5, ...DATA]);
const store = () => useTapeConverterStore.getState();
/** What was saved, once the button's conversion is through: it gives the page a moment to say it is converting first. */
const saved = async () => {
  await waitFor(() => expect(downloads.length).toBeGreaterThan(0));
  return Promise.all(downloads.map(async ({ name, blob }) => ({ name, bytes: [...new Uint8Array(await blob.arrayBuffer())] })));
};

beforeEach(() => {
  downloads.length = 0;
  act(() => store().reset());
});

describe("the Hex Dump tab", () => {
  it("saves a TRS-80 tape's decoded bytes as a .cas, with the leader and sync byte an emulator looks for", async () => {
    render(<Page />);
    act(() => store().openTape("game.cas", CAS));
    fireEvent.click(screen.getByRole("tab", { name: "Hex Dump" }));

    fireEvent.click(screen.getByRole("button", { name: "Download CAS" }));

    expect(await saved()).toEqual([{ name: "game.cas", bytes: [...CAS] }]);
    // Noted with the other conversions: its size is on the page.
    expect(store().conversionCache.get("raw-trs80-cas")).toEqual({ filename: "game.cas", size: CAS.length });
  });

  it("saves any other tape's decoded bytes as they are, as a .bin", async () => {
    const kcs = getEncodingAdapter("kcs")!;
    const payload = new Uint8Array(Buffer.from("HELLO, TAPE 1982"));
    render(<Page />);
    act(() => {
      store().openTape("data.wav", transitionsToWav(kcs.encode(payload, kcs.referenceClockHz), kcs.referenceClockHz));
      store().setSourceEncoding("kcs");
    });
    fireEvent.click(screen.getByRole("tab", { name: "Hex Dump" }));

    expect(screen.queryByRole("button", { name: "Download CAS" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Download Bytes" }));

    expect(await saved()).toEqual([{ name: "data.bin", bytes: [...payload] }]);
  });

  it("offers no file where the tape decoded to no bytes", () => {
    render(<Page />);
    act(() => {
      store().openTape("game.cas", CAS);
      useTapeConverterStore.setState({ decodedBytes: new Uint8Array(0), activeTab: "hex" });
    });

    expect(screen.getByRole("button", { name: "Download CAS" })).toBeDisabled();
  });
});
