/**
 * The main-thread side of the peripheral output channel: one router turns whatever a
 * peripheral drained into store updates, keyed by `output.kind` rather than by device type.
 */
import { routePeripheralOutput } from "@/tools/ide/lib/peripheral-output";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { playPhoneme } from "@/tools/ide/lib/votrax-audio";
import { PHONEME_DURATIONS } from "@/tools/ide/lib/core/emulator/components/peripherals/votrax-sc01";
import { createEmulatorAudio, replaceEmulatorAudio, type SinkAudioContext } from "@/tools/ide/lib/emulator-audio";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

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

  // They were dropped here: nothing played them.
  it("hands sound to the machine's audio, and the page is told what became of it", () => {
    // A browser that has not been clicked yet: its audio is held back.
    const sink = createEmulatorAudio(() => ({ state: "suspended", currentTime: 0, sampleRate: 48000, destination: {}, resume: () => Promise.resolve() }) as unknown as SinkAudioContext);
    const restore = replaceEmulatorAudio(sink);
    const push = jest.spyOn(sink, "push");

    routePeripheralOutput({ kind: "audio", sampleRate: 44100, left: new Float32Array(735), right: new Float32Array(735) });

    expect(push.mock.calls.map(([left, right, rate]) => [left.length, right.length, rate])).toEqual([[735, 735, 44100]]);
    expect(useEmulatorStore.getState().audioState).toBe("needs-user-gesture");
    expect(usePrinterStore.getState().text).toBe("");
    restore();
    useEmulatorStore.getState().setAudioState("silent");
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
