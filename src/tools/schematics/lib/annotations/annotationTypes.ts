/** Bump when a change would make older viewers misread annotations. */
export const ANNOTATIONS_FORMAT_VERSION = 1;

/** Where an annotation attaches: one pin, by reference and pin number, or a whole net by name. */
export type Anchor = { ref: string; pin: string } | { net: string };

/** Whether data was measured on real hardware or made up to show the feature. */
export type Provenance = "measured" | "synthetic";

interface AnnotationBase {
  /** Unique within the project; also names the files of captures and images. */
  id: string;
  title: string;
  /** Free text; line breaks are kept. */
  text?: string;
  /** Day the note was written or the measurement taken (YYYY-MM-DD). */
  date?: string;
}

export interface NoteAnnotation extends AnnotationBase {
  kind: "note";
  anchors: Anchor[];
}

/** A picture such as an oscilloscope screenshot; `image` is a path inside annotations/. */
export interface ImageAnnotation extends AnnotationBase {
  kind: "image";
  anchors: Anchor[];
  image: string;
  provenance: Provenance;
}

/** An oscilloscope capture; each channel names the pin its probe was on. */
export interface WaveformAnnotation extends AnnotationBase {
  kind: "waveform";
  /** Path of the capture file inside annotations/. */
  capture: string;
  provenance: Provenance;
  channels: { name: string; anchor?: Anchor }[];
}

export type Annotation = NoteAnnotation | ImageAnnotation | WaveformAnnotation;

/** `annotations/index.json`: everything recorded about a project beyond its KiCad files. */
export interface AnnotationsFile {
  formatVersion: typeof ANNOTATIONS_FORMAT_VERSION;
  kind: "annotations";
  items: Annotation[];
}

const isString = (value: unknown): value is string => typeof value === "string" && value.length > 0;

function checkAnchor(value: unknown, where: string): Anchor {
  const anchor = (value ?? {}) as Record<string, unknown>;
  if (isString(anchor.ref) && isString(anchor.pin)) return { ref: anchor.ref, pin: anchor.pin };
  if (isString(anchor.net)) return { net: anchor.net };
  throw new Error(`${where}: an anchor needs "ref" and "pin", or "net"`);
}

/** Whether a text can be an annotation's id: lowercase letters, digits and dashes, not starting with a dash. An id names files, so it holds nothing else. */
export const isAnnotationId = (id: string): boolean => /^[a-z0-9][a-z0-9-]*$/.test(id);

/** Checks an annotations file as loaded from JSON; the message names the first problem. */
export function checkAnnotationsFile(data: unknown): AnnotationsFile {
  const file = (data ?? {}) as Record<string, unknown>;
  if (file.formatVersion !== ANNOTATIONS_FORMAT_VERSION) throw new Error(`Unsupported annotations format ${String(file.formatVersion)}; expected ${ANNOTATIONS_FORMAT_VERSION}`);
  if (file.kind !== "annotations" || !Array.isArray(file.items)) throw new Error('Expected an annotations file with "items"');
  const ids = new Set<string>();
  for (const [i, value] of file.items.entries()) {
    const item = (value ?? {}) as Record<string, unknown>;
    const where = `item ${i + 1}${isString(item.id) ? ` (${item.id})` : ""}`;
    if (!isString(item.id) || !isAnnotationId(item.id)) throw new Error(`${where}: "id" must be lowercase letters, digits and dashes`);
    if (ids.has(item.id)) throw new Error(`${where}: the id is used twice`);
    ids.add(item.id);
    if (!isString(item.title)) throw new Error(`${where}: "title" is missing`);
    if (item.kind === "note" || item.kind === "image") {
      if (!Array.isArray(item.anchors)) throw new Error(`${where}: "anchors" is missing`);
      item.anchors.forEach((anchor) => checkAnchor(anchor, where));
      if (item.kind === "image" && !isString(item.image)) throw new Error(`${where}: "image" is missing`);
    } else if (item.kind === "waveform") {
      if (!isString(item.capture)) throw new Error(`${where}: "capture" is missing`);
      if (!Array.isArray(item.channels)) throw new Error(`${where}: "channels" is missing`);
      for (const channel of item.channels as Record<string, unknown>[]) {
        if (!isString(channel.name)) throw new Error(`${where}: a channel has no name`);
        if (channel.anchor !== undefined) checkAnchor(channel.anchor, where);
      }
    } else {
      throw new Error(`${where}: unknown kind ${String(item.kind)}`);
    }
    if ((item.kind === "image" || item.kind === "waveform") && item.provenance !== "measured" && item.provenance !== "synthetic") {
      throw new Error(`${where}: "provenance" must be "measured" or "synthetic"`);
    }
  }
  return data as AnnotationsFile;
}

/** Every anchor of an annotation; a waveform's come from its channels. */
export function annotationAnchors(annotation: Annotation): { anchor: Anchor; channel?: string }[] {
  if (annotation.kind !== "waveform") return annotation.anchors.map((anchor) => ({ anchor }));
  return annotation.channels.flatMap((channel) => (channel.anchor ? [{ anchor: channel.anchor, channel: channel.name }] : []));
}

/** "Z40:6" for a pin, the net name for a net. */
export function formatAnchor(anchor: Anchor): string {
  return "net" in anchor ? anchor.net : `${anchor.ref}:${anchor.pin}`;
}

/** Reads "Z40:6" as a pin and "net:/CPU/ZCLK" as a net. */
export function parseAnchor(text: string): Anchor {
  if (text.startsWith("net:") && text.length > 4) return { net: text.slice(4) };
  const match = /^([^:\s]+):([^:\s]+)$/.exec(text);
  if (!match) throw new Error(`Anchor "${text}" should be REF:PIN (e.g. Z40:6) or net:<name>`);
  return { ref: match[1]!, pin: match[2]! };
}
