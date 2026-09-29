import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { StringDecoder } from "node:string_decoder";
import type { Anchor, WaveformAnnotation } from "@/tools/schematics/lib/annotations/annotationTypes";
import { CAPTURE_FORMAT_VERSION, captureJson, type CaptureFile } from "@/tools/schematics/lib/scope/captureTypes";
import { SiglentCsvReader, type SiglentCapture } from "@/tools/schematics/lib/scope/siglentCsv";
import { annotationsDir, checkAnchors, saveAnnotation } from "./annotationStore";

export interface CaptureRequest {
  project: string;
  /** The CSV export to read. */
  file: string;
  /** The pin or net each probed channel ("C1") was on. */
  probes: Map<string, Anchor>;
  id: string;
  title: string;
  text?: string;
  date?: string;
  synthetic: boolean;
  replace: boolean;
}

async function readCsv(file: string): Promise<{ reader: SiglentCsvReader; sha256: string }> {
  const reader = new SiglentCsvReader();
  const hash = createHash("sha256");
  const decoder = new StringDecoder("utf8");
  for await (const chunk of createReadStream(file)) {
    hash.update(chunk as Buffer);
    reader.push(decoder.write(chunk as Buffer));
  }
  reader.push(decoder.end());
  return { reader, sha256: hash.digest("hex") };
}

/**
 * Reads a Siglent CSV export (streamed, so exports of millions of points work), keeping
 * long records as min/max envelopes; checks every probe's pin or net against the
 * project's last import, then writes annotations/captures/<id>.json and adds the
 * capture to annotations/index.json. Channels without a probe are kept, unanchored.
 */
export async function addCapture({ project, file, probes, id, title, text, date, synthetic, replace }: CaptureRequest): Promise<SiglentCapture> {
  checkAnchors(project, [...probes.values()]);
  const { reader, sha256 } = await readCsv(file);
  const parsed = reader.finish();
  for (const channel of probes.keys()) {
    if (!parsed.channels.some((c) => c.name === channel)) throw new Error(`Probe ${channel}: the export holds ${parsed.channels.map((c) => c.name).join(", ")}`);
  }
  const capture: CaptureFile = {
    formatVersion: CAPTURE_FORMAT_VERSION,
    kind: "capture",
    ...(parsed.instrument && { instrument: parsed.instrument }),
    source: { file: path.basename(file), sha256 },
    start: parsed.start,
    sampleInterval: parsed.sampleInterval,
    recordLength: parsed.recordLength,
    ...(parsed.secondsPerDiv !== undefined && { secondsPerDiv: parsed.secondsPerDiv }),
    channels: parsed.channels,
  };
  const annotation: WaveformAnnotation = {
    id,
    kind: "waveform",
    title,
    ...(text && { text }),
    ...(date && { date }),
    capture: `captures/${id}.json`,
    provenance: synthetic ? "synthetic" : "measured",
    channels: parsed.channels.map((channel) => ({ name: channel.name, ...(probes.has(channel.name) && { anchor: probes.get(channel.name)! }) })),
  };
  saveAnnotation(project, annotation, replace);
  mkdirSync(path.join(annotationsDir(project), "captures"), { recursive: true });
  writeFileSync(path.join(annotationsDir(project), annotation.capture), captureJson(capture));
  return parsed;
}
