import type { CaptureChannel, CaptureFile, ChannelSamples } from "@/tools/schematics/lib/scope/captureTypes";
import { niceStep } from "@/tools/schematics/lib/scope/units";

/** The SDS1000X-E screen: 14 divisions across, 8 down. */
export const DIVISIONS_X = 14;
export const DIVISIONS_Y = 8;

export interface ChannelLayout {
  channel: CaptureChannel;
  voltsPerDiv: number;
  offset: number;
  /** The scale was chosen to fit the trace, as the file does not record it. */
  autoScaled: boolean;
  /** SVG path in division units (x right, y down from the top edge); a closed band for envelopes. */
  path: string;
  filled: boolean;
  /** Where 0 V sits, in divisions from the top (may lie off screen). */
  groundY: number;
}

export interface ScreenLayout {
  secondsPerDiv: number;
  /** Time at the left edge. */
  start: number;
  channels: ChannelLayout[];
  /** Where the trigger (time 0) is, in divisions from the left, when it is on screen. */
  triggerX?: number;
}

const values = (samples: ChannelSamples) => (samples.kind === "raw" ? samples.values : samples.min.concat(samples.max));
const coord = (value: number) => Number(value.toFixed(3));

/** Volts per division and offset from the file, else the 1-2-5 step that fits the trace in 6 divisions, centred. */
function verticalScale(channel: CaptureChannel): { voltsPerDiv: number; offset: number; autoScaled: boolean } {
  if (channel.voltsPerDiv && channel.voltsPerDiv > 0) return { voltsPerDiv: channel.voltsPerDiv, offset: channel.offset ?? 0, autoScaled: false };
  let min = Infinity;
  let max = -Infinity;
  for (const value of values(channel.samples)) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const voltsPerDiv = niceStep((max - min) / 6);
  return { voltsPerDiv, offset: -(min + max) / 2, autoScaled: true };
}

/**
 * Places a capture on the scope's screen: the record from its first sample across 14
 * divisions of the recorded time base, each channel at its volts per division and
 * offset. Raw samples become a polyline; min/max envelopes a filled band.
 */
export function layoutScreen(capture: CaptureFile): ScreenLayout {
  const duration = capture.sampleInterval * Math.max(capture.recordLength - 1, 1);
  const secondsPerDiv = capture.secondsPerDiv && capture.secondsPerDiv > 0 ? capture.secondsPerDiv : duration / DIVISIONS_X;
  const x = (time: number) => coord((time - capture.start) / secondsPerDiv);
  const channels = capture.channels.map((channel): ChannelLayout => {
    const scale = verticalScale(channel);
    const y = (volts: number) => coord(DIVISIONS_Y / 2 - (volts + scale.offset) / scale.voltsPerDiv);
    const { samples } = channel;
    let path: string;
    if (samples.kind === "raw") {
      path = samples.values.map((v, i) => `${i === 0 ? "M" : "L"}${x(capture.start + i * capture.sampleInterval)} ${y(v)}`).join("");
    } else {
      const centre = (i: number) => x(capture.start + (i + 0.5) * samples.bucket * capture.sampleInterval);
      const top = samples.max.map((v, i) => `${i === 0 ? "M" : "L"}${centre(i)} ${y(v)}`);
      const bottom = samples.min.map((v, i) => `L${centre(i)} ${y(v)}`).reverse();
      path = `${top.join("")}${bottom.join("")}Z`;
    }
    return { channel, ...scale, path, filled: samples.kind === "envelope", groundY: coord(DIVISIONS_Y / 2 - scale.offset / scale.voltsPerDiv) };
  });
  const trigger = x(0);
  return { secondsPerDiv, start: capture.start, channels, ...(trigger >= 0 && trigger <= DIVISIONS_X && { triggerX: trigger }) };
}
