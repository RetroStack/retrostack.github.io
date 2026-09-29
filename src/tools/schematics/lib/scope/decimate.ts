import type { ChannelSamples } from "@/tools/schematics/lib/scope/captureTypes";

/** Records up to this many samples are kept whole. */
export const RAW_LIMIT = 16384;
/** Longer records keep at least this many min/max buckets (and fewer than twice as many). */
export const ENVELOPE_BUCKETS = 4096;

/**
 * Min/max decimation in one pass with bounded memory, for exports of up to 14 million
 * points: buckets start one sample wide and pairs merge whenever the list doubles, so
 * the bucket size is a power of two and no peak between samples is lost.
 */
export class MinMaxDecimator {
  private raw: number[] | undefined = [];
  private min: number[] = [];
  private max: number[] = [];
  private bucket = 1;
  private filled = 0;
  private total = 0;

  /** Samples pushed so far. */
  get count(): number {
    return this.total;
  }

  push(value: number): void {
    this.total++;
    if (this.raw) {
      this.raw.push(value);
      if (this.raw.length > RAW_LIMIT) this.raw = undefined;
    }
    const last = this.min.length - 1;
    if (this.filled > 0 && this.filled < this.bucket) {
      this.min[last] = Math.min(this.min[last]!, value);
      this.max[last] = Math.max(this.max[last]!, value);
      this.filled++;
      return;
    }
    if (this.min.length === 2 * ENVELOPE_BUCKETS) this.halve();
    this.min.push(value);
    this.max.push(value);
    this.filled = 1;
  }

  finish(): ChannelSamples {
    if (this.raw) return { kind: "raw", values: this.raw };
    return { kind: "envelope", bucket: this.bucket, min: this.min, max: this.max };
  }

  private halve(): void {
    const merge = (values: number[], pick: (a: number, b: number) => number) => values.flatMap((value, i) => (i % 2 === 0 ? [i + 1 < values.length ? pick(value, values[i + 1]!) : value] : []));
    this.min = merge(this.min, Math.min);
    this.max = merge(this.max, Math.max);
    this.bucket *= 2;
  }
}
