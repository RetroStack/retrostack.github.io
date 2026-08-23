/**
 * The main-thread side of the peripheral output channel: one router turns whatever a
 * peripheral drained into store updates, keyed by `output.kind` rather than by device type.
 */
import { routePeripheralOutput } from "@/tools/ide/lib/peripheral-output";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { playPhoneme } from "@/tools/ide/lib/votrax-audio";
import { PHONEME_DURATIONS } from "@/tools/ide/lib/core/emulator/components/peripherals/votrax-sc01";

jest.mock("@/tools/ide/lib/votrax-audio", () => ({ playPhoneme: jest.fn() }));

describe("routePeripheralOutput", () => {
  beforeEach(() => usePrinterStore.getState().clear());

  it("appends printer bytes to the printer store", () => {
    routePeripheralOutput({ kind: "printer", bytes: [0x48, 0x49, 0x0d, 0x0a] });
    expect(usePrinterStore.getState().text).toBe("HI\n");
  });

  it("speaks phonemes through the Votrax synthesiser with the SC-01's timing", () => {
    routePeripheralOutput({
      kind: "phoneme",
      phonemes: [
        { code: 0x20, inflection: false },
        { code: 0x27, inflection: true },
      ],
    });
    expect(playPhoneme).toHaveBeenNthCalledWith(1, 0x20, false, PHONEME_DURATIONS[0x20]);
    expect(playPhoneme).toHaveBeenNthCalledWith(2, 0x27, true, PHONEME_DURATIONS[0x27]);
  });

  it("drops audio samples, which have no sink yet, without touching the printer", () => {
    routePeripheralOutput({ kind: "audio", left: [1], right: [2] });
    expect(usePrinterStore.getState().text).toBe("");
  });
});

describe("printer output retention", () => {
  it("keeps only the most recent 64 KB", () => {
    // A printer that never stops grew the string without bound; the tail is what matters.
    const chunk = new Array<number>(1024).fill(0x41);
    for (let i = 0; i < 70; i++) usePrinterStore.getState().appendOutput(chunk);
    usePrinterStore.getState().appendOutput([0x45, 0x4e, 0x44]);

    const { text } = usePrinterStore.getState();
    expect(text.length).toBe(64 * 1024);
    expect(text.endsWith("END")).toBe(true);
  });
});
