/** @jest-environment node */
import type { CaptureFile } from "@/tools/schematics/lib/scope/captureTypes";
import { layoutScreen } from "@/tools/schematics/lib/scope/screenLayout";

const capture = (overrides: Partial<CaptureFile>): CaptureFile => ({
  formatVersion: 1,
  kind: "capture",
  start: -7e-6,
  sampleInterval: 1e-6,
  recordLength: 15,
  secondsPerDiv: 1e-6,
  channels: [{ name: "C1", unit: "V", voltsPerDiv: 1, offset: -2, samples: { kind: "raw", values: [0, 5, 0] } }],
  ...overrides,
});

describe("layoutScreen", () => {
  it("spreads the record over 14 divisions of the time base, trigger at time 0", () => {
    const layout = layoutScreen(capture({}));
    expect(layout).toMatchObject({ secondsPerDiv: 1e-6, start: -7e-6, triggerX: 7 });
    // 0 V with a -2 V offset sits 2 divisions below the centre line; 5 V is 3 above it.
    expect(layout.channels[0]).toMatchObject({ voltsPerDiv: 1, offset: -2, autoScaled: false, groundY: 6, path: "M0 6L1 1L2 6", filled: false });
  });

  it("derives the time base from the record when the file lacks it, and leaves off an off-screen trigger", () => {
    const layout = layoutScreen(capture({ secondsPerDiv: undefined, start: 1e-6 }));
    expect(layout.secondsPerDiv).toBeCloseTo(1e-6, 12);
    expect(layout.triggerX).toBeUndefined();
  });

  it("fits a channel without vertical settings in 6 divisions on the 1-2-5 sequence, centred", () => {
    const layout = layoutScreen(capture({ channels: [{ name: "C2", unit: "V", samples: { kind: "raw", values: [0, 4.2] } }] }));
    expect(layout.channels[0]).toMatchObject({ voltsPerDiv: 1, offset: -2.1, autoScaled: true, groundY: 6.1 });
  });

  it("draws an envelope as a closed band from its maxima and minima", () => {
    const layout = layoutScreen(capture({ recordLength: 4, channels: [{ name: "C1", unit: "V", voltsPerDiv: 1, samples: { kind: "envelope", bucket: 2, min: [0, -1], max: [1, 2] } }] }));
    expect(layout.channels[0]).toMatchObject({ path: "M1 3L3 2L3 5L1 4Z", filled: true });
  });
});
