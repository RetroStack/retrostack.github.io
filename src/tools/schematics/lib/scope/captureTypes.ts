/** Bump when a change would make older viewers misread captures. */
export const CAPTURE_FORMAT_VERSION = 1;

/** One channel's samples: all of them, or the lowest and highest of each run of `bucket` samples. */
export type ChannelSamples = { kind: "raw"; values: number[] } | { kind: "envelope"; bucket: number; min: number[]; max: number[] };

export interface CaptureChannel {
  /** Name on the scope's screen: "C1" to "C4". */
  name: string;
  unit: string;
  /** Vertical settings when the capture was saved, when the file records them. */
  voltsPerDiv?: number;
  offset?: number;
  samples: ChannelSamples;
}

/** `annotations/captures/<id>.json`: one oscilloscope capture, time relative to the trigger. */
export interface CaptureFile {
  formatVersion: typeof CAPTURE_FORMAT_VERSION;
  kind: "capture";
  instrument?: { vendor: string; model?: string; serial?: string; firmware?: string };
  /** The exported file this capture was read from. */
  source?: { file: string; sha256: string };
  /** Time of the first sample and between samples, in seconds. */
  start: number;
  sampleInterval: number;
  /** Samples per channel in the export. */
  recordLength: number;
  /** Horizontal setting when the capture was saved. */
  secondsPerDiv?: number;
  channels: CaptureChannel[];
}

/** Checks a capture file as loaded from JSON. */
export function checkCaptureFile(data: unknown): CaptureFile {
  const file = (data ?? {}) as Record<string, unknown>;
  if (file.formatVersion !== CAPTURE_FORMAT_VERSION) throw new Error(`Unsupported capture format ${String(file.formatVersion)}; expected ${CAPTURE_FORMAT_VERSION}`);
  if (file.kind !== "capture" || !Array.isArray(file.channels)) throw new Error('Expected a capture file with "channels"');
  if (typeof file.sampleInterval !== "number" || !(file.sampleInterval > 0)) throw new Error('"sampleInterval" must be a positive number of seconds');
  return data as CaptureFile;
}

const round = (value: number) => Number(value.toPrecision(6));

/**
 * The capture as stable, readable JSON: one key per line and each sample list on a
 * single line, numbers to 6 significant digits (the scope's 8-bit samples need fewer).
 */
export function captureJson(capture: CaptureFile): string {
  const samples = (s: ChannelSamples) =>
    s.kind === "raw" ? { kind: s.kind, values: s.values.map(round) } : { kind: s.kind, bucket: s.bucket, min: s.min.map(round), max: s.max.map(round) };
  const channels = capture.channels.map((channel) => `    ${JSON.stringify({ ...channel, samples: samples(channel.samples) })}`);
  const head = Object.entries({ ...capture, start: round(capture.start), sampleInterval: round(capture.sampleInterval) })
    .filter(([key]) => key !== "channels")
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`);
  return `{\n${head.join(",\n")},\n  "channels": [\n${channels.join(",\n")}\n  ]\n}\n`;
}
