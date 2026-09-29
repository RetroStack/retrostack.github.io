import type { CaptureChannel } from "@/tools/schematics/lib/scope/captureTypes";
import { MinMaxDecimator } from "@/tools/schematics/lib/scope/decimate";

/** A capture read from a CSV export, before it is tied to a project. */
export interface SiglentCapture {
  instrument?: { vendor: string; model?: string; serial?: string; firmware?: string };
  start: number;
  sampleInterval: number;
  recordLength: number;
  secondsPerDiv?: number;
  channels: CaptureChannel[];
  /** Header lines as found, for the record. */
  header: Record<string, string>;
  warnings: string[];
}

const number = (text: string | undefined) => {
  const value = Number(text?.trim());
  return text !== undefined && text.trim() !== "" && Number.isFinite(value) ? value : undefined;
};

/** "CH1: 0.05" → [0, 0.05]; a bare value belongs to the next channel in order. */
function perChannel(cells: string[]): Map<number, number> {
  const out = new Map<number, number>();
  cells.forEach((cell, i) => {
    const match = /^\s*C(?:H)?(\d)\s*:\s*(.*)$/i.exec(cell);
    const value = number(match ? match[2] : cell);
    if (value !== undefined) out.set(match ? Number(match[1]) - 1 : i, value);
  });
  return out;
}

/**
 * Reads a Siglent SDS1000X-E CSV export as text arrives, so exports of millions of
 * points never sit in memory whole. Tolerant of what firmware versions differ in:
 * "Sample Rate" or "Sample Interval", "CH1:" prefixes, spaces, trailing commas,
 * CRLF, a BOM, "Second,Volt" or "Second,Value", and no header at all ("Para Save"
 * off). Data starts at the first row of numbers; each column after time is a channel.
 */
export class SiglentCsvReader {
  private rest = "";
  private readonly header: Record<string, string> = {};
  private columns: string[] | undefined;
  private decimators: MinMaxDecimator[] = [];
  private first: number | undefined;
  private last: number | undefined;
  private rows = 0;
  private skipped = 0;
  private backwards = 0;
  private started = false;

  push(chunk: string): void {
    const lines = (this.rest + chunk).split("\n");
    this.rest = lines.pop()!;
    for (const line of lines) this.line(line);
  }

  finish(): SiglentCapture {
    if (this.rest) this.line(this.rest);
    this.rest = "";
    const warnings: string[] = [];
    if (this.rows === 0) throw new Error("The file holds no rows of samples");
    const header = this.header;
    const byName = new Map(Object.entries(header).map(([name, value]) => [name.toLowerCase(), value]));
    const key = (...names: string[]) => names.map((name) => byName.get(name.toLowerCase())).find((value) => value !== undefined);
    const declared = number(/(\d+)/.exec(key("Record Length") ?? "")?.[1]);
    if (declared !== undefined && declared !== this.rows) warnings.push(`The file has ${this.rows} rows of samples; its header says ${declared}`);
    const rows = (n: number) => `${n} ${n === 1 ? "row" : "rows"}`;
    if (this.skipped > 0) warnings.push(`Skipped ${rows(this.skipped)} that did not hold one number per column`);
    if (this.backwards > 0) warnings.push(`Time runs backwards at ${rows(this.backwards)}`);

    const rate = number(key("Sample Rate"));
    const derived = this.rows > 1 ? (this.last! - this.first!) / (this.rows - 1) : undefined;
    const sampleInterval = number(key("Sample Interval")) ?? (rate ? 1 / rate : undefined) ?? derived;
    if (!sampleInterval || !(sampleInterval > 0)) throw new Error("The sample interval is neither in the header nor derivable from the time column");

    const cells = (name: string) => (key(name) ?? "").split(",");
    const scales = perChannel(cells("Vertical Scale"));
    const offsets = perChannel(cells("Vertical Offset"));
    const sources = cells("Source").map((cell) => /C(?:H)?(\d)/i.exec(cell)?.[1]).filter((n): n is string => n !== undefined);
    const headed = (this.columns ?? []).slice(1).map((cell) => /^C(?:H)?(\d)$/i.exec(cell.trim())?.[1]);
    const unit = (key("Vertical Units") ?? "V").split(",")[0]!.trim() || "V";
    const channels = this.decimators.map((decimator, i): CaptureChannel => {
      const n = headed[i] ?? (sources.length === this.decimators.length ? sources[i] : undefined) ?? String(i + 1);
      const index = Number(n) - 1;
      return {
        name: `C${n}`,
        unit,
        ...(scales.has(index) ? { voltsPerDiv: scales.get(index) } : scales.has(i) ? { voltsPerDiv: scales.get(i) } : {}),
        ...(offsets.has(index) ? { offset: offsets.get(index) } : offsets.has(i) ? { offset: offsets.get(i) } : {}),
        samples: decimator.finish(),
      };
    });
    const model = key("Model Number", "Model");
    const serial = key("Serial Number");
    const firmware = key("Software Version");
    return {
      ...(model || serial || firmware ? { instrument: { vendor: "Siglent", ...(model && { model }), ...(serial && { serial }), ...(firmware && { firmware }) } } : {}),
      start: this.first!,
      sampleInterval,
      recordLength: this.rows,
      ...(number(key("Horizontal Scale")) !== undefined && { secondsPerDiv: number(key("Horizontal Scale")) }),
      channels,
      header,
      warnings,
    };
  }

  private line(raw: string): void {
    const cells = raw.replace(/^﻿/, "").replace(/\r$/, "").split(",");
    while (cells.length > 0 && cells[cells.length - 1]!.trim() === "") cells.pop();
    if (cells.length === 0) return;
    const values = cells.map(number);
    if (values.every((value) => value !== undefined)) {
      this.sample(values as number[]);
      return;
    }
    if (this.started) {
      this.skipped++;
      return;
    }
    if (/^(second|time)s?$/i.test(cells[0]!.trim())) {
      this.columns = cells;
      return;
    }
    this.header[cells[0]!.trim()] = cells.slice(1).join(",").trim();
  }

  private sample([time, ...values]: number[]): void {
    if (!this.started) {
      this.started = true;
      this.decimators = values.map(() => new MinMaxDecimator());
      this.first = time;
    }
    if (values.length !== this.decimators.length) {
      this.skipped++;
      return;
    }
    if (this.last !== undefined && time! < this.last) this.backwards++;
    this.last = time;
    this.rows++;
    values.forEach((value, i) => this.decimators[i]!.push(value));
  }
}

/** Reads a whole CSV export held in memory. */
export function parseSiglentCsv(text: string): SiglentCapture {
  const reader = new SiglentCsvReader();
  reader.push(text);
  return reader.finish();
}
