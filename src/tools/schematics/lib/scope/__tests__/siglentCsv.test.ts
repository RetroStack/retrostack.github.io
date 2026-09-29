/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseSiglentCsv, SiglentCsvReader } from "@/tools/schematics/lib/scope/siglentCsv";

const fixture = (name: string) => readFileSync(path.join(process.cwd(), "test-fixtures/schematics/siglent", name), "utf8");

describe("parseSiglentCsv", () => {
  it("reads an SDS1104X-E export with a sample rate and CH1: prefixes", () => {
    const capture = parseSiglentCsv(fixture("sigfycsv-sds1104x-e.csv"));
    expect(capture).toMatchObject({ start: -0.00007, sampleInterval: 1e-8, recordLength: 7, secondsPerDiv: 0.00001 });
    expect(capture.channels).toEqual([{ name: "C1", unit: "V", voltsPerDiv: 0.05, offset: 0, samples: { kind: "raw", values: [-0.194, -0.192, -0.192, -0.194, -0.194, -0.196, -0.198] } }]);
    expect(capture.warnings).toEqual(["The file has 7 rows of samples; its header says 14000"]);
    expect(capture.instrument).toBeUndefined();
  });

  it("reads the Sample Interval style with CRLF, a BOM, trailing commas and the instrument", () => {
    const capture = parseSiglentCsv(fixture("sample-interval-value.csv"));
    expect(capture).toMatchObject({ start: -3e-6, sampleInterval: 1e-6, recordLength: 6, secondsPerDiv: 5e-7, warnings: [] });
    expect(capture.instrument).toEqual({ vendor: "Siglent", model: "SDS1104X-E", serial: "SDSMMEBC0R0000", firmware: "8.2.6.1.37R9" });
    expect(capture.channels).toEqual([{ name: "C2", unit: "V", voltsPerDiv: 2, offset: -3, samples: { kind: "raw", values: [5, 4.96, 0.2, 0.04, 4.96, 5] } }]);
    expect(capture.header["Model Number"]).toBe("SDS1104X-E");
  });

  it("takes one channel per column after time", () => {
    const text = ["Sample Interval,1.0E-08", "Vertical Scale,CH1: 1.0,CH3: 0.5", "Source,CH1,CH3", "Second,Volt,Volt", "0,1,2", "1E-08,1.5,2.5"].join("\n");
    const capture = parseSiglentCsv(text);
    expect(capture.channels.map((c) => [c.name, c.voltsPerDiv, c.samples])).toEqual([
      ["C1", 1, { kind: "raw", values: [1, 1.5] }],
      ["C3", 0.5, { kind: "raw", values: [2, 2.5] }],
    ]);
  });

  it("derives the sample interval from the time column when the header is off", () => {
    const capture = parseSiglentCsv("-2e-6,0\n-1e-6,1\n0,0\n1e-6,1\n");
    expect(capture.sampleInterval).toBeCloseTo(1e-6, 12);
    expect(capture.channels.map((c) => c.name)).toEqual(["C1"]);
  });

  it("warns about rows it skipped and time running backwards", () => {
    const capture = parseSiglentCsv("Sample Interval,1\nSecond,Volt\n0,1\n1,oops\n2,2\n1.5,3\n2.5,4,5\n");
    expect(capture.warnings).toEqual(["Skipped 2 rows that did not hold one number per column", "Time runs backwards at 1 row"]);
  });

  it("refuses a file without samples", () => {
    expect(() => parseSiglentCsv("Record Length,Analog:14000\nSecond,Volt\n")).toThrow(/no rows of samples/);
  });
});

describe("SiglentCsvReader", () => {
  it("reads text in chunks split anywhere, lines included, like the whole text", () => {
    const text = fixture("sample-interval-value.csv");
    const reader = new SiglentCsvReader();
    for (let i = 0; i < text.length; i += 7) reader.push(text.slice(i, i + 7));
    expect(reader.finish()).toEqual(parseSiglentCsv(text));
  });
});
