/** @jest-environment node */
import { parseSiglentCsv } from "@/tools/schematics/lib/scope/siglentCsv";
import { EXAMPLE_CAPTURES, LINE, MASTER, T, T1 } from "../exampleCaptures";
import { siglentCsv } from "../syntheticScope";

const ns = 1e-9;

/** Times where each channel of an example crosses `level` volts, read back from its CSV. */
function edges(id: string, level: number) {
  const example = EXAMPLE_CAPTURES.find((e) => e.id === id)!;
  const capture = parseSiglentCsv(siglentCsv(example.scope));
  return capture.channels.map(({ samples }) => {
    if (samples.kind !== "raw") throw new Error("expected every sample");
    const rising: number[] = [];
    const falling: number[] = [];
    samples.values.forEach((v, i) => {
      const before = samples.values[i - 1];
      const t = capture.start + i * capture.sampleInterval;
      if (before !== undefined && before < level && v >= level) rising.push(t);
      if (before !== undefined && before >= level && v < level) falling.push(t);
    });
    return { rising, falling, max: Math.max(...samples.values) };
  });
}

const after = (times: number[], t: number) => times.find((time) => time > t)!;
const expectNear = (actual: number, expected: number, tolerance = 5 * ns) => expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
const gaps = (times: number[]) => times.slice(1).map((t, i) => t - times[i]!);

describe("example captures", () => {
  it("probe existing channels at REF:PIN, and say they are simulated", () => {
    for (const example of EXAMPLE_CAPTURES) {
      expect(Object.keys(example.probes)).toEqual(example.scope.channels.map((_, i) => `C${i + 1}`));
      for (const pin of Object.values(example.probes)) expect(pin).toMatch(/^[A-Z]+\d+:\d+$/);
      expect(example.text).toMatch(/^Simulated example, not a measurement\./);
    }
  });

  it("run the Z80 at the master clock divided by 6, 50 % duty, pulled up to about 4.8 V", () => {
    const [clock] = edges("z80-clock", 2.5);
    expectNear(after(clock!.rising, -2 * ns), 0);
    for (const gap of gaps(clock!.rising)) expectNear(gap, T, 2 * ns);
    expectNear(after(clock!.falling, 0) - after(clock!.rising, -2 * ns), T / 2);
    expect(clock!.max).toBeGreaterThan(4.6);
  });

  it("step the 74LS92's Q3 shortly after every third falling edge of the master clock", () => {
    const [master, q3] = edges("master-oscillator", 1.8);
    for (const gap of gaps(master!.falling)) expectNear(gap, MASTER, 3 * ns);
    for (const edge of [...q3!.rising, ...q3!.falling]) {
      const lag = edge - master!.falling.filter((t) => t < edge).at(-1)!;
      expect(lag).toBeGreaterThan(30 * ns);
      expect(lag).toBeLessThan(45 * ns);
    }
    expect(gaps(q3!.rising).every((gap) => Math.abs(gap - 6 * MASTER) < 3 * ns)).toBe(true);
  });

  it("time the opcode fetch as Zilog's data sheet: /M1 over T1–T2, /MREQ and /RD from mid T1 to T3, then a refresh /MREQ without /RD", () => {
    const [clock, m1, mreq, rd] = edges("z80-opcode-fetch", 2);
    const t1 = after(clock!.rising, T1 - 5 * ns);
    expectNear(t1, T1);
    expectNear(after(m1!.falling, -5 * ns), 0);
    expectNear(after(m1!.rising, 0), t1 + 2 * T + 70 * ns);
    const fetchRead = [after(mreq!.falling, 0), after(mreq!.rising, 0)];
    expectNear(fetchRead[0]!, t1 + T / 2 + 60 * ns);
    expectNear(fetchRead[1]!, t1 + 2 * T + 55 * ns);
    expectNear(after(rd!.falling, 0), t1 + T / 2 + 70 * ns);
    expectNear(after(rd!.rising, 0), t1 + 2 * T + 55 * ns);
    const refresh = [after(mreq!.falling, fetchRead[1]!), after(mreq!.rising, fetchRead[1]!)];
    expectNear(refresh[0]!, t1 + 2.5 * T + 60 * ns);
    expectNear(refresh[1]!, t1 + 3.5 * T + 55 * ns);
    expect(rd!.falling.some((t) => t > refresh[0]! && t < refresh[1]!)).toBe(false);
  });

  it("repeat lines at 672 master clocks, with sync 8 µs into HDRV's 288-clock high time", () => {
    const [sync, hdrv] = edges("video-sync", 2);
    for (const gap of gaps(sync!.rising)) expectNear(gap, LINE, 40 * ns);
    expectNear(after(sync!.falling, 0) - after(sync!.rising, -1e-7), 5.2e-6, 60 * ns);
    const hdrvRise = hdrv!.rising.filter((t) => t < 0).at(-1)!;
    expectNear(hdrvRise, -8e-6, 40 * ns);
    expectNear(after(hdrv!.falling, hdrvRise) - hdrvRise, 288 * MASTER, 40 * ns);
  });
});
