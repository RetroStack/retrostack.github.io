/** @jest-environment node */
import { captureJson, checkCaptureFile, type CaptureFile } from "@/tools/schematics/lib/scope/captureTypes";

const CAPTURE: CaptureFile = {
  formatVersion: 1,
  kind: "capture",
  instrument: { vendor: "Siglent", model: "SDS1104X-E" },
  start: -7.000000000001e-5,
  sampleInterval: 1e-8,
  recordLength: 3,
  secondsPerDiv: 1e-5,
  channels: [
    { name: "C1", unit: "V", voltsPerDiv: 0.05, samples: { kind: "raw", values: [0.1 + 0.2, -0.194, 5] } },
    { name: "C2", unit: "V", samples: { kind: "envelope", bucket: 2, min: [0, 1 / 3], max: [1, 2] } },
  ],
};

describe("captureJson", () => {
  it("writes one line per channel and rounds to 6 significant digits, time included", () => {
    const text = captureJson(CAPTURE);
    const lines = text.split("\n");
    expect(lines.filter((line) => line.startsWith('    {"name"'))).toHaveLength(2);
    const back = checkCaptureFile(JSON.parse(text));
    expect(back.start).toBe(-7e-5);
    expect(back.sampleInterval).toBe(1e-8);
    expect(back.channels[0]!.samples).toEqual({ kind: "raw", values: [0.3, -0.194, 5] });
    expect(back.channels[1]!.samples).toEqual({ kind: "envelope", bucket: 2, min: [0, 0.333333], max: [1, 2] });
    expect(captureJson(back)).toBe(text);
  });
});

describe("checkCaptureFile", () => {
  it("refuses other versions and captures without a sample interval", () => {
    expect(() => checkCaptureFile({ ...CAPTURE, formatVersion: 2 })).toThrow(/Unsupported capture format 2/);
    expect(() => checkCaptureFile({ ...CAPTURE, sampleInterval: 0 })).toThrow(/"sampleInterval" must be a positive/);
  });
});
